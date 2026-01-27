import { useEffect, useState, useRef, useCallback } from 'react';
import { MessageReader, MessageWriter } from '@foxglove/rosmsg2-serialization';
import { parse } from '@foxglove/rosmsg';

interface Channel {
  id: number;
  topic: string;
  encoding: string;
  schemaName: string;
  schema: string;
}

export function useFoxglove(url: string, reconnectDelay = 3000) {
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string>('');
  const [channels, setChannels] = useState<Channel[]>([]);
  const ws = useRef<WebSocket | null>(null);
  const channelMap = useRef<Map<string, Channel>>(new Map());
  const callbacks = useRef<Map<number, (data: any) => void>>(new Map());
  const subscriptions = useRef<Map<string, number>>(new Map());
  const messageReaders = useRef<Map<number, MessageReader>>(new Map());
  const messageWriters = useRef<Map<number, MessageWriter>>(new Map());
  const publishedChannels = useRef<Map<string, number>>(new Map());
  const subId = useRef(1);
  const pubId = useRef(1);
  const reconnectTimeout = useRef<number | undefined>(undefined);
  const shouldReconnect = useRef(true);
  const lastProcessed = useRef<Map<number, number>>(new Map());
  const throttleMap = useRef<Map<number, number>>(new Map());
  const stats = useRef({ incoming: 0, processed: 0, dropped: 0 });

  useEffect(() => {
    const interval = setInterval(() => {
      if (stats.current.incoming > 0) {
        console.log(`📊 Stats (1s): Incoming: ${stats.current.incoming} | Processed: ${stats.current.processed} | Dropped: ${stats.current.dropped}`);
        stats.current.incoming = 0;
        stats.current.processed = 0;
        stats.current.dropped = 0;
      }
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const connect = useCallback(() => {
    if (ws.current?.readyState === WebSocket.OPEN || ws.current?.readyState === WebSocket.CONNECTING) {
      return;
    }

    const socket = new WebSocket(url, ['foxglove.websocket.v1', 'foxglove.sdk.v1']);
    ws.current = socket;
    
    socket.binaryType = 'arraybuffer';

    socket.onopen = () => {
      console.log('🔌 Connected');
      setConnected(true);
      setError('');
    };

    socket.onerror = () => {
      setError('Connection error');
    };

    socket.onclose = () => {
      setConnected(false);
      callbacks.current.clear();
      messageReaders.current.clear();
      messageWriters.current.clear();
      publishedChannels.current.clear();
      
      if (shouldReconnect.current) {
        setError(`Disconnected. Reconnecting in ${reconnectDelay / 1000}s...`);
        reconnectTimeout.current = window.setTimeout(connect, reconnectDelay);
      }
    };

    socket.onmessage = (event) => {
      try {
        if (typeof event.data === 'string') {
          const msg = JSON.parse(event.data);
          handleTextMessage(msg);
        } else if (event.data instanceof ArrayBuffer) {
          handleBinaryMessage(event.data);
        }
      } catch (err) {
        console.error('Message handling error:', err);
      }
    };

    function handleBinaryMessage(buffer: ArrayBuffer) {
      stats.current.incoming++;
      try {
        const view = new DataView(buffer);
        const opcode = view.getUint8(0);

        if (opcode === 1) {
          const subscriptionId = view.getUint32(1, true);
          
          // Check throttle
          const throttle = throttleMap.current.get(subscriptionId);
          if (throttle) {
              const last = lastProcessed.current.get(subscriptionId) || 0;
              const now = Date.now();
              if (now - last < throttle) {
                  stats.current.dropped++;
                  return; // Skip decoding
              }
              lastProcessed.current.set(subscriptionId, now);
          }
          
          stats.current.processed++;
          const messageData = new Uint8Array(buffer, 13);
          
          const reader = messageReaders.current.get(subscriptionId);
          const cb = callbacks.current.get(subscriptionId);
          
          if (reader && cb) {
            try {
              const decoded = reader.readMessage(messageData);
              cb(decoded);
            } catch (err) {
              console.error('Failed to decode message:', err);
            }
          }
        }
      } catch (err) {
        console.error('Binary message error:', err);
      }
    }

    function handleTextMessage(msg: any) {
      if (msg.op === 'advertise') {
        const newChannels = msg.channels as Channel[];
        console.log(`📡 Advertised ${newChannels.length} new channels`);
        
        // Merge with existing channels instead of clearing
        newChannels.forEach((ch: Channel) => {
            channelMap.current.set(ch.topic, ch);
        });
        
        // Update state with all known channels from the map
        setChannels(Array.from(channelMap.current.values()));
      }
      else if (msg.op === 'unadvertise') {
          const channelIds = msg.channelIds as number[];
          console.log(`🚫 Unadvertised ${channelIds.length} channels`);
          
          // Remove from map
          for (const [topic, ch] of channelMap.current.entries()) {
              if (channelIds.includes(ch.id)) {
                  channelMap.current.delete(topic);
              }
          }
           // Update state
          setChannels(Array.from(channelMap.current.values()));
      } 
      else if (msg.op === 'serverInfo') {
        console.log('ℹ️ Server:', msg.name, 'Capabilities:', msg.capabilities);
      }
    }
  }, [url, reconnectDelay]);

  useEffect(() => {
    shouldReconnect.current = true;
    connect();

    return () => {
      shouldReconnect.current = false;
      if (reconnectTimeout.current) {
        clearTimeout(reconnectTimeout.current);
      }
      if (ws.current) {
        ws.current.close();
      }
    };
  }, [connect]);
  const subscribe = useCallback((topic: string, callback: (data: any) => void, throttleDelay?: number) => {
    const channel = channelMap.current.get(topic);
    if (!channel || !ws.current || ws.current.readyState !== WebSocket.OPEN) {
      return;
    }

    if (subscriptions.current.has(topic)) {
      const existingId = subscriptions.current.get(topic)!;
      callbacks.current.set(existingId, callback);
      if (throttleDelay) {
          throttleMap.current.set(existingId, throttleDelay);
      } else {
          throttleMap.current.delete(existingId); // Remove if no throttle specified
      }
      return;
    }

    const id = subId.current++;
    callbacks.current.set(id, callback);
    subscriptions.current.set(topic, id);
    if (throttleDelay) {
        throttleMap.current.set(id, throttleDelay);
    }
    
    // Safety check for schema
    if (!channel.schema) {
        console.error(`❌ No schema found for ${topic}`);
        return;
    }

    try {
      // Helper to strip default values from schema lines
      const removeDefaults = (schema: string) => {
        return schema.split('\n').map(line => {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('=')) return line;
          return line.replace(/^(\s*\w+(?:\[[^\]]*\])?\s+\w+)\s+[^#\s].*$/, '$1');
        }).join('\n');
      };

      const cleanSchema = removeDefaults(channel.schema);
      const definitions = parse(cleanSchema);
      const reader = new MessageReader(definitions);
      messageReaders.current.set(id, reader);
      console.log(`📤 Subscribed to ${topic} (Throttle: ${throttleDelay || 0}ms)`);
    } catch (err) {
      console.error(`Failed to create reader for ${topic}:`, err);
      return;
    }

    ws.current.send(JSON.stringify({
      op: 'subscribe',
      subscriptions: [{ id, channelId: channel.id }]
    }));
  }, []);

  const advertise = useCallback((topic: string, schemaName: string, schema: string) => {
    if (!ws.current || ws.current.readyState !== WebSocket.OPEN) {
      console.warn('⚠️ Cannot advertise: not connected');
      return;
    }
    
    if (publishedChannels.current.has(topic)) {
      console.log('ℹ️ Already advertised:', topic);
      return;
    }

    const id = pubId.current++;
    publishedChannels.current.set(topic, id);

    try {
      const removeDefaults = (schema: string) => {
        return schema.split('\n').map(line => {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('=')) return line;
          return line.replace(/^(\s*\w+(?:\[[^\]]*\])?\s+\w+)\s+[^#\s].*$/, '$1');
        }).join('\n');
      };

      const cleanSchema = removeDefaults(schema);
      const definitions = parse(cleanSchema);
      const writer = new MessageWriter(definitions);
      messageWriters.current.set(id, writer);

      ws.current.send(JSON.stringify({
        op: 'advertise',
        channels: [{
          id,
          topic,
          encoding: 'cdr',
          schemaName,
          schema: cleanSchema
        }]
      }));
      
      console.log(`📣 Advertised ${topic} with ID ${id}`);
    } catch (err) {
      console.error(`❌ Failed to advertise ${topic}:`, err);
      publishedChannels.current.delete(topic);
    }
  }, []);

  const publish = useCallback((topic: string, message: any) => {
    if (!ws.current || ws.current.readyState !== WebSocket.OPEN) {
      console.warn('⚠️ Cannot publish: not connected');
      return;
    }
    
    const channelId = publishedChannels.current.get(topic);
    if (channelId === undefined) {
      console.warn(`⚠️ Cannot publish to ${topic}: not advertised. Call advertise() first.`);
      return;
    }

    const writer = messageWriters.current.get(channelId);
    if (!writer) {
      console.warn(`⚠️ Cannot publish to ${topic}: no writer found`);
      return;
    }

    try {
      // Encode message to CDR binary
      const data = writer.writeMessage(message);
      
      // Create binary message: [opcode: 1][channelId: 4][timestamp: 8][data]
      const buffer = new ArrayBuffer(13 + data.length);
      const view = new DataView(buffer);
      
      view.setUint8(0, 1); // opcode: message data
      view.setUint32(1, channelId, true); // channel ID (little-endian)
      view.setBigUint64(5, BigInt(Date.now() * 1000000), true); // timestamp in nanoseconds (little-endian)
      
      // Copy message data
      new Uint8Array(buffer, 13).set(data);
      
      ws.current.send(buffer);
      console.log(`📨 Published to ${topic}`);
    } catch (err) {
      console.error(`❌ Failed to publish to ${topic}:`, err);
    }
  }, []);

  return { connected, error, channels, subscribe, advertise, publish };
}
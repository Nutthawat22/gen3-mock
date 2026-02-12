import { useEffect, useState, useRef, useCallback } from 'react';



interface ROSBridgeMessage {
  op: string;
  topic?: string;
  type?: string;
  msg?: any;
  service?: string;
  args?: any;
  result?: boolean;
  values?: any;
  id?: string;
}

export function useROSBridge(url: string = 'ws://localhost:3000', reconnectDelay = 3000) {
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string>('');
  const ws = useRef<WebSocket | null>(null);
  
  // Topic -> [Callback]
  const subscribers = useRef<Map<string, Set<(data: any) => void>>>(new Map());
  // Topic -> Advertised ID
  const advertisedTopics = useRef<Set<string>>(new Set());
  
  const reconnectTimeout = useRef<number | undefined>(undefined);
  const shouldReconnect = useRef(true);
  
  const connect = useCallback(() => {
    if (ws.current?.readyState === WebSocket.OPEN || ws.current?.readyState === WebSocket.CONNECTING) {
      return;
    }

    // Connect to our new Node.js server (BFF)
    const socket = new WebSocket(url);
    ws.current = socket;

    socket.onopen = () => {
      console.log('🔌 Server WS Connected');
      setConnected(true);
      setError('');
      
      // Resubscribe to existing topics on reconnection
      subscribers.current.forEach((_, topic) => {
        sendSubscribe(topic);
      });
      
      // Re-advertise existing topics
      advertisedTopics.current.forEach(() => {
         // Re-advertise if needed
      });
    };

    socket.onerror = () => {
      setError('Connection error');
    };

    socket.onclose = () => {
      setConnected(false);
      console.log('🔌 Server WS Disconnected');
      
      if (shouldReconnect.current) {
        setError(`Disconnected. Reconnecting in ${reconnectDelay / 1000}s...`);
        reconnectTimeout.current = window.setTimeout(connect, reconnectDelay);
      }
    };

    socket.onmessage = (event) => {
      try {
        const data: ROSBridgeMessage = JSON.parse(event.data as string);
        
        if (data.op === 'publish' && data.topic && data.msg) {
          const topicSubscribers = subscribers.current.get(data.topic);
          if (topicSubscribers) {
            topicSubscribers.forEach(cb => cb(data.msg)); 
          }
        } 
        // We no longer handle service_response for topics list here via WS
        // If we want topics list, we should add an API endpoint for it.
      } catch (err) {
        console.error('Message handling error:', err);
      }
    };

  }, [url, reconnectDelay]);

  const sendSubscribe = (topic: string) => {
    if (ws.current?.readyState === WebSocket.OPEN) {
        ws.current.send(JSON.stringify({
            op: 'subscribe',
            topic: topic
        }));
    }
  };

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


  const subscribe = useCallback((topic: string, callback: (data: any) => void) => {
    if (!subscribers.current.has(topic)) {
      subscribers.current.set(topic, new Set());
      sendSubscribe(topic); // Send wire subscription only on first subscriber
    }
    subscribers.current.get(topic)?.add(callback);

    // Return unsubscribe function
    return () => {
       const subs = subscribers.current.get(topic);
       if (subs) {
           subs.delete(callback);
       }
    };
  }, []);

  const publish = useCallback((topic: string, message: any, type?: string) => {
    if (!ws.current || ws.current.readyState !== WebSocket.OPEN) {
      return;
    }
    
    ws.current.send(JSON.stringify({
      op: 'publish',
      topic: topic,
      type: type, 
      msg: message
    }));
  }, []);
  
  const advertise = useCallback((topic: string, type: string) => {
      if (!ws.current || ws.current.readyState !== WebSocket.OPEN) return;
      
      advertisedTopics.current.add(topic);
      ws.current.send(JSON.stringify({
          op: 'advertise',
          topic: topic,
          type: type
      }));
  }, []);

  return { connected, error, subscribe, publish, advertise };
}
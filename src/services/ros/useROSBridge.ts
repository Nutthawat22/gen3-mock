import { useEffect, useState, useRef, useCallback } from 'react';

export interface Channel {
  id: number;
  topic: string;
  type: string;
}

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

export function useROSBridge(url: string, reconnectDelay = 3000) {
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string>('');
  const [channels, setChannels] = useState<Channel[]>([]);
  const ws = useRef<WebSocket | null>(null);
  
  // Topic -> [Callback]
  const subscribers = useRef<Map<string, Set<(data: any) => void>>>(new Map());
  // Topic -> Advertised ID (not strictly needed for simple rosbridge but good for tracking)
  const advertisedTopics = useRef<Set<string>>(new Set());
  
  const reconnectTimeout = useRef<number | undefined>(undefined);
  const shouldReconnect = useRef(true);
  
  const connect = useCallback(() => {
    if (ws.current?.readyState === WebSocket.OPEN || ws.current?.readyState === WebSocket.CONNECTING) {
      return;
    }

    // Default to port 9090 if not specified (standard rosbridge port)
    // But respecting the passed URL.
    const socket = new WebSocket(url);
    ws.current = socket;

    socket.onopen = () => {
      console.log('🔌 ROSBridge Connected');
      setConnected(true);
      setError('');
      
      // Resubscribe to existing topics on reconnection
      subscribers.current.forEach((_, topic) => {
        sendSubscribe(topic);
      });
      
      // Re-advertise existing topics
      advertisedTopics.current.forEach(() => {
          // We don't have the type stored easily here for re-advertise without complexity, 
          // but usually components will re-advertise on mount/change. 
          // For now, we rely on components ensuring advertise is called if needed.
          // Or we can store type in advertisedTopics map.
      });

      // Fetch topics list
      updateTopicsList();
    };

    socket.onerror = () => {
      setError('Connection error');
    };

    socket.onclose = () => {
      setConnected(false);
      console.log('🔌 ROSBridge Disconnected');
      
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
        } else if (data.op === 'service_response' && data.service === '/rosapi/topics' && data.values) {
           // Parse topics response
           const topics = data.values.topics as string[];
           const types = data.values.types as string[];
           
           if (topics && types && topics.length === types.length) {
               const newChannels: Channel[] = topics.map((t, i) => ({
                   id: i, // Dummy ID
                   topic: t,
                   type: types[i]
               }));
               setChannels(newChannels);
               console.log(`📡 Discovered ${newChannels.length} topics`);
           }
        }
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

  const updateTopicsList = () => {
      if (ws.current?.readyState === WebSocket.OPEN) {
          ws.current.send(JSON.stringify({
              op: 'call_service',
              service: '/rosapi/topics',
              id: 'topics_request'
          }));
      }
  };

  useEffect(() => {
    shouldReconnect.current = true;
    connect();
    
    // Poll for topics every 5 seconds
    const interval = setInterval(updateTopicsList, 5000);

    return () => {
      shouldReconnect.current = false;
      clearInterval(interval);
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
        /* 
           We generally don't unsubscribe from the server immediately 
           to avoid thrashing if comp unmounts/remounts quickly.
           But we remove the local callback.
        */
       const subs = subscribers.current.get(topic);
       if (subs) {
           subs.delete(callback);
           if (subs.size === 0) {
               // Optional: send unsubscribe op to server
               // ws.current?.send(JSON.stringify({ op: 'unsubscribe', topic }));
               // subscribers.current.delete(topic);
           }
       }
    };
  }, []);

  const publish = useCallback((topic: string, message: any, type?: string) => {
    if (!ws.current || ws.current.readyState !== WebSocket.OPEN) {
      return;
    }
    
    // Note: ROSBridge doesn't strictly require advertise before publish, 
    // but it's good practice to provide type if known or previously advertised.
    
    ws.current.send(JSON.stringify({
      op: 'publish',
      topic: topic,
      type: type, // Optional but helpful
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

  const callService = useCallback((service: string, type: string, args: any) => {
      return new Promise((resolve, reject) => {
          if (!ws.current || ws.current.readyState !== WebSocket.OPEN) {
              reject(new Error("ROS Bridge not connected"));
              return;
          }

          const id = `service_call_${Math.random().toString(36).substr(2, 9)}`;
          
          const handleResponse = (event: MessageEvent) => {
              try {
                  const data: ROSBridgeMessage = JSON.parse(event.data as string);
                  if (data.op === 'service_response' && data.id === id) {
                       ws.current?.removeEventListener('message', handleResponse);
                       if (data.result) {
                           resolve(data.values);
                       } else {
                           // Sometimes result is false but values has info, or true/false indicates success/fail
                           // For service_response, 'result' usually means success of the *call*, not necessarily the logic.
                           // Actually rosbridge v2 protocol:
                           // op: service_response, id: <id>, service: <service>, values: <return values>, result: <boolean user result>
                           resolve(data.values); 
                       }
                  }
              } catch (e) {
                  // ignore other messages
              }
          };

          ws.current.addEventListener('message', handleResponse);

          ws.current.send(JSON.stringify({
              op: 'call_service',
              id: id,
              service: service,
              type: type,
              args: args
          }));
          
          // Timeout
          setTimeout(() => {
              ws.current?.removeEventListener('message', handleResponse);
              reject(new Error("Service call timed out"));
          }, 5000);
      });
  }, []);

  return { connected, error, channels, subscribe, publish, advertise, callService };
}
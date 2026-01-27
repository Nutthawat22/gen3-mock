import { useEffect, useRef, useCallback } from 'react';

export function useROSBridge(url: string) {
  const ws = useRef<WebSocket | null>(null);
  const connected = useRef(false);

  useEffect(() => {
    const socket = new WebSocket(url);
    ws.current = socket;

    socket.onopen = () => {
      console.log('🌉 ROSBridge connected');
      connected.current = true;
    };

    socket.onclose = () => {
      console.log('🌉 ROSBridge disconnected');
      connected.current = false;
    };

    return () => {
      socket.close();
    };
  }, [url]);

  const publish = useCallback((topic: string, msgType: string, msg: any) => {
    if (!ws.current || ws.current.readyState !== WebSocket.OPEN) {
      console.warn('⚠️ ROSBridge not connected');
      return;
    }

    const message = {
      op: 'publish',
      topic,
      type: msgType,
      msg
    };

    ws.current.send(JSON.stringify(message));
    console.log('📨 Published via ROSBridge:', topic);
  }, []);

  const publishTwistStamped = useCallback((
    topic: string, 
    linear: { x: number, y: number, z: number }, 
    angular: { x: number, y: number, z: number },
    frameId: string = 'base_link'
  ) => {
    const now = Date.now() / 1000;
    const sec = Math.floor(now);
    const nanosec = Math.floor((now - sec) * 1e9);

    const msg = {
      header: {
        stamp: { sec, nanosec },
        frame_id: frameId
      },
      twist: {
        linear,
        angular
      }
    };

    publish(topic, 'geometry_msgs/TwistStamped', msg);
  }, [publish]);

  return { publish, publishTwistStamped };
}
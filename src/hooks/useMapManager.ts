import { useCallback, useState, useEffect, useRef } from 'react';



interface MapManagerProps {
  rosbridgeUrl: string;
}

interface OccupancyGrid {
  header: any;
  info: {
    resolution: number;
    width: number;
    height: number;
    origin: {
      position: { x: number; y: number; z: number };
      orientation: { x: number; y: number; z: number; w: number };
    };

  };
  data: number[];
}

// Match types for slam_toolbox/deserialize_map




// ============================================
// Main Hook
// ============================================
export function useMapManager({ rosbridgeUrl }: MapManagerProps) {
  const [lastAction, setLastAction] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const mapDataRef = useRef<OccupancyGrid | null>(null);
  const currentMapNameRef = useRef<string>('');

  // ============================================
  // ROSBridge Connection
  // ============================================
  // ============================================
  // ROSBridge Connection
  // ============================================
  useEffect(() => {
    const ws = new WebSocket(rosbridgeUrl);
    wsRef.current = ws;

    // Helper functions defined inside effect to avoid closure staleness
    // and ensuring access to the specific websocket instance
    const saveStaticMap = () => {
      if (ws.readyState !== WebSocket.OPEN) return;
      const basePath = `/home/nutthawat/maps/${currentMapNameRef.current}`;

      ws.send(JSON.stringify({
        op: 'call_service',
        id: 'save_static_' + Date.now(),
        service: '/map_saver/save_map',
        args: {
          map_topic: '/map',
          map_url: basePath,
          image_format: 'pgm',
          map_mode: 'trinary',
          free_thresh: 0.25,
          occupied_thresh: 0.65
        }
      }));
    };



    const handleServiceResponse = (msg: any) => {
      if (msg.id?.startsWith('save_slam')) {
        if (msg.values?.result === 1 || msg.values?.result === 0) {
          console.log(`✅ [DEBUG] SLAM map saved (.posegraph) (Result: ${msg.values?.result})`);
          setLastAction('✅ Step 1/3: SLAM saved. Saving static map...');
          saveStaticMap();
        } else {
          setLoading(false);
          console.warn('SLAM save failed. Response:', msg);
          setLastAction(`❌ SLAM save failed (Result: ${msg.values?.result})`);
        }
      } else if (msg.id?.startsWith('save_static')) {
        setLoading(false);
        if (msg.result === true || msg.values?.result === true) {
          console.log('✅ Static map saved (.pgm + .yaml)');
          setLastAction(`✅ Map saved to server at ~/maps/${currentMapNameRef.current}`);
        } else {
          console.error('Static save failed:', msg);
          setLastAction(`❌ Static save failed on server. Details: ${JSON.stringify(msg)}`);
        }
      } else if (msg.id?.startsWith('deserialize_map')) {
        console.log('📥 [DEBUG] SLAM deserialize response received:', JSON.stringify(msg, null, 2));
        
        if (msg.values?.result === 0 || msg.values?.result === 1 || msg.result === true) { 
           console.log('✅ [DEBUG] SLAM reported success.');
           setLastAction('✅ SLAM map loaded via deserialize_map!');
        } else {
           console.warn('⚠️ [DEBUG] SLAM reported failure. Result:', msg.values?.result);
           setLastAction(`❌ SLAM load failed. Result code: ${msg.values?.result}. Check backend logs.`);
        }
        
        // Static map fallback REMOVED for debugging
        
      } else if (msg.id?.startsWith('load_map')) {
        setLoading(false);
        console.log('Map load response:', msg);
        if (msg.values?.result === 0) {
          setLastAction(prev => prev.includes('failed') ? '⚠️ SLAM failed, but Static Map loaded.' : '✅ Map fully loaded (SLAM + Static)!');
        } else {
          console.error('Load map failed:', msg);
          setLastAction(`❌ Static Load failed. Details: ${JSON.stringify(msg)}`);
        }
      }
    };

    ws.onopen = () => {
      console.log('✅ Map Manager ROSBridge connected');
      setConnected(true);

      // Subscribe to /map topic to get occupancy grid
      ws.send(JSON.stringify({
        op: 'subscribe',
        topic: '/map',
        type: 'nav_msgs/OccupancyGrid'
      }));
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);

      // Handle map topic data
      if (msg.topic === '/map') {
        mapDataRef.current = msg.msg;
        // console.log('📍 Map data updated:', msg.msg.info); // Removed spammy log
      }

      // Handle service responses
      if (msg.op === 'service_response') {
        handleServiceResponse(msg);
      }
    };

    ws.onerror = () => setConnected(false);
    ws.onclose = () => setConnected(false);

    return () => ws.close();
  }, [rosbridgeUrl]);

  // ============================================
  // Save Map (Main Entry Point)
  // ============================================
  const saveMap = useCallback((mapName: string) => {
    if (!connected || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setLastAction('❌ Not connected to ROSBridge');
      return;
    }

    if (!mapName.trim()) {
      setLastAction('❌ Map name required');
      return;
    }

    if (!mapDataRef.current) {
      setLastAction('❌ No map data received from /map topic');
      return;
    }

    setLoading(true);
    currentMapNameRef.current = mapName;
    setLastAction(`Step 1/3: Saving SLAM map...`);

    const basePath = `/home/nutthawat/maps/${mapName}`;

    // Step 1: Save SLAM map
    wsRef.current.send(JSON.stringify({
      op: 'call_service',
      id: 'save_slam_' + Date.now(),
      service: '/slam_toolbox/serialize_map',
      args: {
        filename: basePath
      }
    }));

    // Steps 2 & 3 are triggered by service response callbacks
  }, [connected]);

  // ============================================
  // Load Map
  // ============================================
  const loadMap = useCallback((mapName: string) => {
    if (!connected || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setLastAction('❌ Not connected to ROSBridge');
      return;
    }

    if (!mapName.trim()) {
      setLastAction('❌ Map name required');
      return;
    }

    setLoading(true);
    setLastAction(`Loading map: ${mapName}...`);

    currentMapNameRef.current = mapName;
    const basePath = `/home/nutthawat/maps/${mapName}`; 
    console.log(`📤 [DEBUG] Sending deserialize_map request for: ${basePath}`);

    // Step 1: Try to deserialize SLAM state
    wsRef.current.send(JSON.stringify({
      op: 'call_service',
      id: 'deserialize_map_' + Date.now(),
      service: '/slam_toolbox/deserialize_map',
      args: {
        filename: basePath, 
        match_type: 1, 
        initial_pose: { x: 0, y: 0, theta: 0 }
      }
    }));
    
    // Static map load REMOVED
  }, [connected]);

  return { saveMap, loadMap, loading, lastAction, connected };
}
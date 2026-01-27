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
  useEffect(() => {
    const ws = new WebSocket(rosbridgeUrl);
    wsRef.current = ws;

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
        console.log('📍 Map data updated:', msg.msg.info);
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
  // Service Response Handler
  // ============================================
  const handleServiceResponse = (msg: any) => {
    if (msg.id?.startsWith('save_slam')) {
      // SLAM serialize completed
      // NOTE: slam_toolbox sometimes returns 0 even on success or when already saved.
      // We will proceed if result is 0 or 1.
      if (msg.values?.result === 1 || msg.values?.result === 0) {
        console.log(`✅ SLAM map saved (.posegraph) (Result: ${msg.values?.result})`);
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
    } else if (msg.id?.startsWith('load_map')) {
      setLoading(false);
      console.log('Map load response:', msg);
      // nav2_msgs/LoadMap returns result=0 for success
      if (msg.values?.result === 0) {
        setLastAction('✅ Map loaded from PGM/YAML!');
      } else {
        console.error('Load map failed:', msg);
        setLastAction(`❌ Load failed. Details: ${JSON.stringify(msg)}`);
      }
    }
  };

  // ============================================
  // Save Static Map (Step 2)
  // ============================================
  const saveStaticMap = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

    // Use relative path matching the configured map directory in start script
    const basePath = `/home/nutthawat/maps/${currentMapNameRef.current}`;

    wsRef.current.send(JSON.stringify({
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

    // Standard map_server load_map expects absolute path to yaml
    const yamlPath = `/home/nutthawat/maps/${mapName}.yaml`;

    wsRef.current.send(JSON.stringify({
      op: 'call_service',
      id: 'load_map_' + Date.now(),
      service: '/map_server/load_map',
      args: {
        map_url: yamlPath
      }
    }));
  }, [connected]);

  return { saveMap, loadMap, loading, lastAction, connected };
}
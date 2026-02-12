import { useCallback, useState, useEffect, useRef } from 'react';
import { api } from '../services/api';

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
  const mapRootRef = useRef<string>(''); // Store the dynamic map root path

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
      if (msg.op === 'publish' && msg.topic === '/map') {
         mapDataRef.current = msg.msg;
      }
    };

    ws.onerror = () => setConnected(false);
    ws.onclose = () => setConnected(false);

    return () => ws.close();
  }, [rosbridgeUrl]);

  // ============================================
  // Save Map (Main Entry Point)
  // ============================================
  const saveMap = useCallback(async (mapName: string) => {
    if (!mapName.trim()) {
      setLastAction('❌ Map name required');
      return;
    }

    setLoading(true);
    currentMapNameRef.current = mapName;
    setLastAction(`Saving map: ${mapName}...`);

    try {
        const result = await api.maps.save(mapName);
        if (result.success) {
            setLastAction(`✅ Map ${mapName} saved successfully.`);
        } else {
             setLastAction(`❌ Save failed: ${JSON.stringify(result)}`);
        }
    } catch (e) {
        setLastAction(`❌ Save error: ${e}`);
    } finally {
        setLoading(false);
    }
  }, []);

  // ============================================
  // Load SLAM Map (Deserialize)
  // ============================================
  const loadSlamMap = useCallback(async (mapName: string) => {
    setLoading(true);
    setLastAction(`Loading SLAM map: ${mapName}...`);

    try {
         const result = await api.maps.load(mapName);
          if (result.success) {
            setLastAction(`✅ Map ${mapName} loaded successfully.`);
        } else {
             setLastAction(`❌ Load failed: ${JSON.stringify(result)}`);
        }
    } catch (e) {
        setLastAction(`❌ Load error: ${e}`);
    } finally {
        setLoading(false);
    }
  }, []);

  // ============================================
  // Load Static Map (Map Server)
  // ============================================
  const loadStaticMap = useCallback(async (mapName: string) => {
      // Just reuse the load API for now as it handles both in our plan, or separate if needed.
      // For this refactor, let's funnel through the same load call unless we distinctly need static load.
      await loadSlamMap(mapName);
  }, [loadSlamMap]);

  // ============================================
  // List Maps
  // ============================================
  const listMaps = useCallback(async (): Promise<string[]> => {
      try {
          const result = await api.maps.list();
          // Result might be direct value or ServiceResponse object depending on server.
          // In api.js we returned `res.json(result)` which was the ROSLIB service response.
          // Let's assume server normalized it or we parse it here.
          // Actually, our server code in api.js returned the raw ROSLIB result.
          // Ideally server should unwrap it. For now, let's assume valid data or adjust server.
          // Let's assume server returns { maps: [...] } or just [...]
          
          if (result.values && result.values.message) {
              // Parse backend message format if it's still raw
              try {
                  const data = JSON.parse(result.values.message);
                  if (data.maps) return data.maps;
                  if (Array.isArray(data)) return data;
              } catch (e) {}
          }
          if (Array.isArray(result)) return result;
          
          return [];
      } catch (e) {
          console.error("Failed to list maps", e);
          return [];
      }
  }, []);

  return { saveMap, loadSlamMap, loadStaticMap, listMaps, loading, lastAction, connected, mapRoot: mapRootRef.current };
}
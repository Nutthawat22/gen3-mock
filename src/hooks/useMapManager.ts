import { useCallback, useState, useRef } from 'react';
import { MapService } from '../api/service/MapService';



interface MapManagerProps {
  rosbridgeUrl: string;
}

// interface OccupancyGrid {
//   header: any;
//   info: {
//     resolution: number;
//     width: number;
//     height: number;
//     origin: {
//       position: { x: number; y: number; z: number };
//       orientation: { x: number; y: number; z: number; w: number };
//     };

//   };
//   data: number[];
// }

export function useMapManager({ rosbridgeUrl: _rosbridgeUrl }: MapManagerProps) {
  const [lastAction, setLastAction] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, _setConnected] = useState(false);
  const currentMapNameRef = useRef<string>('');
  const mapRootRef = useRef<string>('');



  const saveMap = useCallback(async (mapName: string) => {
    if (!mapName.trim()) {
      setLastAction('❌ Map name required');
      return;
    }

    setLoading(true);
    setLastAction(`Saving SLAM map '${mapName}' via API...`);

    try {
        await MapService.saveSlamMap(mapName);
        setLastAction(`✅ Map '${mapName}' saved successfully (SLAM + Static)`);
    } catch (error: any) {
        console.error('Save failed:', error);
        setLastAction(`❌ Save failed: ${error.message || 'Unknown error'}`);
    } finally {
        setLoading(false);
    }
  }, []);

  const loadSlamMap = useCallback((mapName: string) => {
    if (!connected || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setLastAction('❌ Not connected to ROSBridge');
      return;
    }

    if (!mapName.trim()) {
      setLastAction('❌ Map name required');
      return;
    }

    setLoading(true);
    setLastAction(`Loading SLAM map: ${mapName}...`);

    currentMapNameRef.current = mapName;
    const rootPath = mapRootRef.current || '/home/nutthawat/maps';
    const basePath = `${rootPath}/${mapName}`; 
    console.log(`📤 [DEBUG] Sending deserialize_map request for: ${basePath}`);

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
  }, [connected]);

  const loadStaticMap = useCallback((mapName: string) => {
    if (!connected || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setLastAction('❌ Not connected to ROSBridge');
      return;
    }

    setLoading(true);
    setLastAction(`Loading Static map: ${mapName}...`);
    currentMapNameRef.current = mapName;
    
    const rootPath = mapRootRef.current || '/home/nutthawat/maps';
    const yamlPath = `${rootPath}/${mapName}.yaml`;

    console.log(`📤 [DEBUG] Sending load_map request for: ${yamlPath}`);

    wsRef.current.send(JSON.stringify({
      op: 'call_service',
      id: 'load_map_' + Date.now(),
      service: '/map_server/load_map',
      args: {
        map_url: yamlPath
      }
    }));
  }, [connected]);

  const listMaps = useCallbackAsync(async (): Promise<string[]> => {
    if (!connected || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      console.warn('❌ Not connected to ROSBridge');
      return [];
    }

    return new Promise((resolve, _reject) => {
      const serviceId = 'list_maps_' + Date.now();
      
      const handleListResponse = (event: MessageEvent) => {
        const msg = JSON.parse(event.data);
        if (msg.op === 'service_response' && msg.id === serviceId) {
           wsRef.current?.removeEventListener('message', handleListResponse);
           if (msg.result === true || msg.values?.success === true) {
             try {
                const rawMessage = msg.values?.message || '{}';
                let responseData: any;
                
                try {
                  responseData = JSON.parse(rawMessage);
                } catch {
                   console.warn("Failed to parse map list inner JSON");
                   responseData = [];
                }

                // Handle new format { root: "...", maps: [...] }
                if (responseData && typeof responseData === 'object' && !Array.isArray(responseData) && responseData.maps) {
                    mapRootRef.current = responseData.root || '';
                    console.log(`✅ [DEBUG] Updated Map Root: ${mapRootRef.current}`);
                    resolve(responseData.maps);
                } 
                // Handle legacy/simple format [ "map1", ... ]
                else if (Array.isArray(responseData)) {
                    resolve(responseData);
                }
                else {
                    resolve([]);
                }
             } catch (e) {
                console.error("Failed to parse map list JSON", e);
                resolve([]);
             }
           } else {
             console.error("List maps service failed", msg);
             resolve([]);
           }
        }
      };

      wsRef.current?.addEventListener('message', handleListResponse);

      wsRef.current?.send(JSON.stringify({
        op: 'call_service',
        id: serviceId,
        service: '/hmi_manager/list_maps',
        args: {}
      }));

      // Timeout fallback
      setTimeout(() => {
        wsRef.current?.removeEventListener('message', handleListResponse);
        // resolve([]); // Don't reject, just return empty to avoid crashing UI
      }, 5000);
    });
  }, [connected]);

  return { saveMap, loadSlamMap, loadStaticMap, listMaps, loading, lastAction, connected, mapRoot: mapRootRef.current };
}

// Helper for async callbacks
function useCallbackAsync<T extends (...args: any[]) => Promise<any>>(callback: T, deps: any[]) {
    return useCallback(callback, deps);
}
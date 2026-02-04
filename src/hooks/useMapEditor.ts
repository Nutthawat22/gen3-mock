import { useRef, useCallback, useState, useEffect } from 'react';

// ROS Constants for Occupancy Grid
const OCCUPIED = 100;
const FREE = 0;
const UNKNOWN = -1;

// Pixel Colors
const COLOR_OCCUPIED = { r: 0, g: 0, b: 0, a: 255 };       // Black
const COLOR_FREE = { r: 255, g: 255, b: 255, a: 255 };     // White
const COLOR_UNKNOWN = { r: 205, g: 205, b: 205, a: 255 };  // Gray



export function useMapEditor(rosbridgeUrl: string) {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  
  // Connect to ROS
  useEffect(() => {
    const ws = new WebSocket(rosbridgeUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('✅ Map Editor connected to ROSBridge');
      setConnected(true);
    };

    ws.onclose = () => setConnected(false);
    return () => ws.close();
  }, [rosbridgeUrl]);

  /**
   * Convert OccupancyGrid message to ImageData for Canvas
   */
  /**
   * Convert OccupancyGrid message to ImageData for Canvas
   */
  const gridToImageData = useCallback((msg: any): ImageData | null => {
    if (!msg || !msg.info || !msg.data) return null;

    const width = msg.info.width;
    const height = msg.info.height;
    let data = msg.data;
    
    // Handle Base64 encoded data (common in rosbridge for large arrays)
    if (typeof data === 'string') {
      const binaryString = atob(data);
      const len = binaryString.length;
      const bytes = new Int8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      data = bytes;
    }

    // Create ImageData
    const imageData = new ImageData(width, height);
    const buf = imageData.data;

    // Iterate
    for (let i = 0; i < width * height; i++) {
        const val = (i < data.length) ? data[i] : UNKNOWN; 
        
        // Fix Vertical Flip:
        // ROS (0,0) is Bottom-Left. Canvas (0,0) is Top-Left.
        // We need to map ROS row 'y' to Canvas row 'height - 1 - y'.
        const x = i % width;
        const y = Math.floor(i / width);
        
        const targetY = height - 1 - y;
        const targetIndex = (targetY * width + x) * 4; // RGBA = 4 bytes
        const offset = targetIndex;
      
        // MapViewer-like Logic:
        // val = -1 (Unknown) -> Gray
        // val = 0 (Free) -> White
        // val = 100 (Occupied) -> Black
        // val 1..99 -> Grayscale (Probability)
      
        if (val === -1) {
            // Unknown (Gray)
            buf[offset] = COLOR_UNKNOWN.r;
            buf[offset + 1] = COLOR_UNKNOWN.g;
            buf[offset + 2] = COLOR_UNKNOWN.b;
            buf[offset + 3] = COLOR_UNKNOWN.a;
        } else if (val === 0) {
            // Free (White)
            buf[offset] = COLOR_FREE.r;
            buf[offset + 1] = COLOR_FREE.g;
            buf[offset + 2] = COLOR_FREE.b;
            buf[offset + 3] = COLOR_FREE.a;
        } else {
            // Occupied (Black) - simplified for Editor (Binary)
            buf[offset] = COLOR_OCCUPIED.r;
            buf[offset + 1] = COLOR_OCCUPIED.g;
            buf[offset + 2] = COLOR_OCCUPIED.b;
            buf[offset + 3] = COLOR_OCCUPIED.a;
        }
    }

    return imageData;
  }, []);

  /**
   * Convert Canvas ImageData back to OccupancyGrid data array
   */
  const canvasToGridData = useCallback((imageData: ImageData): number[] => {
    const { width, height, data } = imageData;
    const gridData = new Array(width * height);

    for (let i = 0; i < width * height; i++) {
        const offset = i * 4;
        const r = data[offset];
        // Thresholding
        if (r < 128) {
            gridData[i] = OCCUPIED;
        } else if (r > 200) {
            gridData[i] = FREE;
        } else {
            gridData[i] = UNKNOWN;
        }
    }
    return gridData;
  }, []);

  /**
   * Publish edited map to /edited_map topic
   */
  const publishEditedMap = useCallback((
    originalMapMsg: any, 
    imageData: ImageData
  ) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

    const newData = canvasToGridData(imageData);
    
    // Construct new message based on original
    const newMsg = {
      ...originalMapMsg,
      data: newData,
      header: {
        ...originalMapMsg.header,
        stamp: { sec: Math.floor(Date.now() / 1000), nanosec: 0 } // Update timestamp
      }
    };

    // Publish
    wsRef.current.send(JSON.stringify({
      op: 'publish',
      topic: '/edited_map',
      type: 'nav_msgs/OccupancyGrid',
      msg: newMsg
    }));
    
    console.log('✅ Published to /edited_map');
  }, [canvasToGridData]);

  /**
   * Trigger remote save (map_saver) for the edited topic
   */
  const saveEditedMap = useCallback((mapName: string, rootPath: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

    // Use dynamic root path
    const basePath = `${rootPath}/${mapName}`;
    console.log(`💾 Saving edited map to ${basePath}...`);

    wsRef.current.send(JSON.stringify({
      op: 'call_service',
      id: 'save_edited_' + Date.now(),
      service: '/map_saver/save_map',
      args: {
        map_topic: '/edited_map', // Important: Save the edited topic!
        map_url: basePath,
        image_format: 'pgm',
        map_mode: 'trinary',
        free_thresh: 0.25,
        occupied_thresh: 0.65
      }
    }));
  }, []);

  /**
   * Helper: Convert ImageData to DataURL
   */
  const imageDataToDataUrl = (imageData: ImageData): string => {
      const canvas = document.createElement('canvas');
      canvas.width = imageData.width;
      canvas.height = imageData.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      ctx.putImageData(imageData, 0, 0);
      return canvas.toDataURL();
  };

  /**
   * Load a map from the server for editing
   * Returns the processed image data URL and metadata
   */
  const loadMap = useCallback(async (mapName: string, rootPath: string): Promise<{ dataUrl: string, metadata: any } | null> => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        console.error("❌ Not connected to ROSBridge");
        return null;
    }

    if (!rootPath) {
        console.error("❌ Root path not provided for loadMap");
        return null;
    }

    return new Promise((resolve) => {
        const serviceId = 'load_map_edit_' + Date.now();
        const path = `${rootPath}/${mapName}.yaml`; 
        
        console.log(`📤 Loading map for editor: ${path}`);

        const handleResponse = (event: MessageEvent) => {
            const msg = JSON.parse(event.data);
            if (msg.op === 'service_response' && msg.id === serviceId) {
                 wsRef.current?.removeEventListener('message', handleResponse);
                 if (msg.result === true || (msg.values && msg.values.result === 0)) {
                     const mapMsg = msg.values.map;
                     if (mapMsg) {
                         const imageData = gridToImageData(mapMsg);
                         if (imageData) {
                             const dataUrl = imageDataToDataUrl(imageData);
                             
                             // Construct metadata
                             const metadata = {
                                 resolution: mapMsg.info.resolution,
                                 origin: [mapMsg.info.origin.position.x, mapMsg.info.origin.position.y, 0], 
                                 width: mapMsg.info.width,
                                 height: mapMsg.info.height,
                                 occupied_thresh: 0.65, // Defaults
                                 free_thresh: 0.25,
                                 negate: 0
                             };
                             resolve({ dataUrl, metadata });
                         } else {
                             resolve(null);
                         }
                     } else {
                         resolve(null);
                     }
                 } else {
                     console.error("Load failed", msg);
                     resolve(null);
                 }
            }
        };

        wsRef.current?.addEventListener('message', handleResponse);
        wsRef.current?.send(JSON.stringify({
            op: 'call_service',
            id: serviceId,
            service: '/map_server/load_map',
            args: { map_url: path }
        }));
    });
  }, [gridToImageData]);

  return {
    connected,
    gridToImageData,
    publishEditedMap,
    saveEditedMap,
    loadMap
  };
}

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
      // Safety check for data length
      const val = (i < data.length) ? data[i] : UNKNOWN; 
      const offset = i * 4;
      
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
         // Even if probability is 50%, we treat as obstacle for editing clarity?
         // Or threshold? Standard is > 65.
         // Let's force Black for visibility.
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
  const saveEditedMap = useCallback((mapName: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

    const basePath = `/home/nutthawat/maps/${mapName}`;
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

  return {
    connected,
    gridToImageData,
    publishEditedMap,
    saveEditedMap
  };
}

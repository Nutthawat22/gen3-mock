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
  const gridToImageData = useCallback((msg: any): ImageData | null => {
    if (!msg || !msg.info || !msg.data) return null;

    const width = msg.info.width;
    const height = msg.info.height;
    const data = msg.data;
    
    // Create ImageData
    const imageData = new ImageData(width, height);
    const buf = imageData.data;

    // Flip Y-axis? ROS maps usually start bottom-left, Canvas starts top-left.
    // Standard map_server PGM loading might align them. 
    // Usually we need to flip rows if we want "up" to be "up".
    // For now, let's assume direct mapping and fix if inverted.
    
    for (let i = 0; i < data.length; i++) {
      const val = data[i];
      const offset = i * 4;
      
      if (val === OCCUPIED) {
        buf[offset] = COLOR_OCCUPIED.r;
        buf[offset + 1] = COLOR_OCCUPIED.g;
        buf[offset + 2] = COLOR_OCCUPIED.b;
        buf[offset + 3] = COLOR_OCCUPIED.a;
      } else if (val === FREE) {
        buf[offset] = COLOR_FREE.r;
        buf[offset + 1] = COLOR_FREE.g;
        buf[offset + 2] = COLOR_FREE.b;
        buf[offset + 3] = COLOR_FREE.a;
      } else {
        buf[offset] = COLOR_UNKNOWN.r;
        buf[offset + 1] = COLOR_UNKNOWN.g;
        buf[offset + 2] = COLOR_UNKNOWN.b;
        buf[offset + 3] = COLOR_UNKNOWN.a;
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
      const g = data[offset + 1];
      const b = data[offset + 2];
      // const a = data[offset + 3];

      // Simple thresholding
      // Blackish -> Occupied
      // Whiteish -> Free
      // Grayish -> Unknown
      
      // If R, G, B are low (< 50) -> Occupied
      // If R, G, B are high (> 200) -> Free
      // Else -> Unknown
      
      if (r < 100 && g < 100 && b < 100) {
        gridData[i] = OCCUPIED;
      } else if (r > 200 && g > 200 && b > 200) {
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

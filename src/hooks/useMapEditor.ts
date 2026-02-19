import { useRef, useCallback } from 'react';
import { MapService } from '../api/service/MapService';
import { parsePGM } from '../utils/mapParsers';
import yaml from 'js-yaml';

const OCCUPIED = 100;
const FREE = 0;
const UNKNOWN = -1;
const COLOR_OCCUPIED = { r: 0, g: 0, b: 0, a: 255 };       // Black
const COLOR_FREE = { r: 255, g: 255, b: 255, a: 255 };     // White
const COLOR_UNKNOWN = { r: 205, g: 205, b: 205, a: 255 };  // Gray

export function useMapEditor() {
  const wsRef = useRef<WebSocket | null>(null);
  const gridToImageData = useCallback((msg: any): ImageData | null => {
    if (!msg || !msg.info || !msg.data) return null;

    const width = msg.info.width;
    const height = msg.info.height;
    let data = msg.data;
    
    if (typeof data === 'string') {
      const binaryString = atob(data);
      const len = binaryString.length;
      const bytes = new Int8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      data = bytes;
    }

    const imageData = new ImageData(width, height);
    const buf = imageData.data;

    for (let i = 0; i < width * height; i++) {
        const val = (i < data.length) ? data[i] : UNKNOWN; 
        const x = i % width;
        const y = Math.floor(i / width);
        const targetY = height - 1 - y;
        const targetIndex = (targetY * width + x) * 4;
        const offset = targetIndex;
      
        if (val === -1) {
            buf[offset] = COLOR_UNKNOWN.r;
            buf[offset + 1] = COLOR_UNKNOWN.g;
            buf[offset + 2] = COLOR_UNKNOWN.b;
            buf[offset + 3] = COLOR_UNKNOWN.a;
        } else if (val === 0) {
            buf[offset] = COLOR_FREE.r;
            buf[offset + 1] = COLOR_FREE.g;
            buf[offset + 2] = COLOR_FREE.b;
            buf[offset + 3] = COLOR_FREE.a;
        } else {
            buf[offset] = COLOR_OCCUPIED.r;
            buf[offset + 1] = COLOR_OCCUPIED.g;
            buf[offset + 2] = COLOR_OCCUPIED.b;
            buf[offset + 3] = COLOR_OCCUPIED.a;
        }
    }

    return imageData;
  }, []);

  const canvasToGridData = useCallback((imageData: ImageData): number[] => {
    const { width, height, data } = imageData;
    const gridData = new Array(width * height);

    for (let i = 0; i < width * height; i++) {
        const offset = i * 4;
        const r = data[offset];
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

  const publishEditedMap = useCallback((
    originalMapMsg: any, 
    imageData: ImageData
  ) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    const newData = canvasToGridData(imageData);
    const newMsg = {
      ...originalMapMsg,
      data: newData,
      header: {
        ...originalMapMsg.header,
        stamp: { sec: Math.floor(Date.now() / 1000), nanosec: 0 }
      }
    };

    wsRef.current.send(JSON.stringify({
      op: 'publish',
      topic: '/edited_map',
      type: 'nav_msgs/OccupancyGrid',
      msg: newMsg
    }));
    
    console.log('✅ Published to /edited_map');
  }, [canvasToGridData]);

  const saveEditedMap = useCallback((mapName: string, rootPath: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

    const basePath = `${rootPath}/${mapName}`;
    console.log(`💾 Saving edited map to ${basePath}...`);

    wsRef.current.send(JSON.stringify({
      op: 'call_service',
      id: 'save_edited_' + Date.now(),
      service: '/map_saver/save_map',
      args: {
        map_topic: '/edited_map',
        map_url: basePath,
        image_format: 'pgm',
        map_mode: 'trinary',
        free_thresh: 0.25,
        occupied_thresh: 0.65
      }
    }));
  }, []);

  const loadMap = useCallback(async (mapName: string): Promise<{ dataUrl: string, metadata: any, annotations?: any } | null> => {

     try {
         console.log(`📤 Loading map for editor: ${mapName}`);
         const data = await MapService.getMap(mapName);

         if (data) {
             const { yaml_data: yamlContent, pgm_data: pgmBase64 } = data;
             
             if (!yamlContent || !pgmBase64) {
                 console.error("Missing YAML or PGM data in response");
                 return null;
             }

             const parsedYaml: any = yaml.load(yamlContent);

             let binaryString;
             try {
                binaryString = atob(pgmBase64);
             } catch (e) {
                console.error("Failed to decode PGM data (expecting Base64)", e);
                return null;
             }
             
             const len = binaryString.length;
             const bytes = new Uint8Array(len);
             for (let i = 0; i < len; i++) {
                 bytes[i] = binaryString.charCodeAt(i);
             }
             const { width, height, dataUrl } = parsePGM(bytes.buffer);

             const metadata = {
                 image: dataUrl,
                 resolution: parsedYaml.resolution,
                 origin: parsedYaml.origin,
                 width: width,
                 height: height,
                 occupied_thresh: parsedYaml.occupied_thresh,
                 free_thresh: parsedYaml.free_thresh,
                 negate: parsedYaml.negate || 0
             };

             let annotations = null;
             if (data.editor_custom) {
                 try {
                     const customData = JSON.parse(data.editor_custom);
                     if (customData) {
                         annotations = customData;
                         console.log("Loaded annotations from editor_custom:", annotations);
                     }
                 } catch (e) {
                     console.warn("Failed to parse editor_custom JSON:", e);
                 }
             }

             return { dataUrl, metadata, annotations };
         } else {
             console.error("Load failed, no data");
             return null;
         }

     } catch (e) {
         console.error("Exception loading map:", e);
         return null;
     }
  }, []);

  return {
    gridToImageData,
    publishEditedMap,
    saveEditedMap,
    loadMap
  };
}

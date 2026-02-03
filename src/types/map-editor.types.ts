export interface Point {
  x: number; // world coordinates in meters
  y: number;
}

export interface MapMetadata {
  image: string;
  resolution: number; // meters per pixel
  origin: [number, number, number]; // [x, y, theta]
  occupied_thresh: number;
  free_thresh: number;
  negate: number;
  width: number;
  height: number;
}

export interface Waypoint {
  id: string;
  name: string;
  position: Point;
  orientation: number; // radians
  type: 'standard' | 'charging' | 'parking' | 'pickup' | 'dropoff';
  metadata?: Record<string, any>;
}

export interface Path {
  id: string;
  name: string;
  waypoints: string[]; // references to waypoint IDs
  type: 'patrol' | 'delivery' | 'custom';
  metadata?: Record<string, any>;
}

export interface Zone {
  id: string;
  name: string;
  polygon: Point[]; // world coordinates
  type: 'forbidden' | 'speed_limit' | 'restricted';
  properties: {
    speed_limit?: number; // m/s
    priority?: number;
  };
  metadata?: Record<string, any>;
}

export interface MapAnnotations {
  mapId: string;
  mapMetadata: MapMetadata;
  waypoints: Waypoint[];
  paths: Path[];
  zones: Zone[];
  version: string;
  lastModified: string;
}

export type EditorMode = 'select' | 'add-waypoint' | 'draw-path' | 'draw-zone' | 'pan' | 'brush';

export interface EditorState {
  mode: EditorMode;
  brushSize: number;
  brushValue: number; // 0 (occupied) or 255 (free)
  selectedId: string | null;
  selectedType: 'waypoint' | 'path' | 'zone' | null;
  annotations: MapAnnotations;
  history: MapAnnotations[]; // for undo/redo
  historyIndex: number;
}

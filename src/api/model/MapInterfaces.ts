export interface MapItem {
    name: string;
}

export interface MapMetadata {
    resolution: number;
    width: number;
    height: number;
    origin: {
        position: { x: number; y: number; z: number };
        orientation: { x: number; y: number; z: number; w: number };
    };
}

export interface Waypoint {
    id: string;
    name: string;
    type: string;
    position: { x: number; y: number; z?: number };
    orientation: number; // theta
}

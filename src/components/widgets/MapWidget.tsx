import { MapViewer } from '../map/MapViewer';
import type { CSSProperties } from 'react';

interface MapWidgetProps {
    mapData: any;
    robotPose: { x: number; y: number; yaw: number } | null;
    rosbridgeUrl?: string;
}

export function MapWidget({ mapData, robotPose, rosbridgeUrl = 'ws://localhost:9090' }: MapWidgetProps) {
    return (
        <div style={containerStyle}>
            <MapViewer
                mapData={mapData}
                robotPose={robotPose}
                rosbridgeUrl={rosbridgeUrl}
            />
        </div>
    );
}

const containerStyle: CSSProperties = {
    width: '100%',
    height: '100%',
    overflow: 'hidden'
};

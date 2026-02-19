import { MapManagerPanel } from '../../../shared/map/MapManagerPanel';
import type { CSSProperties } from 'react';

interface MapManagerWidgetProps {
    rosbridgeUrl?: string;
}

export function MapManagerWidget({ rosbridgeUrl = 'ws://localhost:9090' }: MapManagerWidgetProps) {
    return (
        <div style={containerStyle}>
            <MapManagerPanel rosbridgeUrl={rosbridgeUrl} />
        </div>
    );
}

const containerStyle: CSSProperties = {
    width: '100%',
    height: '100%',
    overflow: 'auto'
};

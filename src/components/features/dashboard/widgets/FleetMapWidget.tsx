import { MultiRobotMapViewer } from '../../../shared/map/MultiRobotMapViewer';
import type { CSSProperties } from 'react';

interface FleetMapWidgetProps {
    mapData: any;
    robots: any[];
}

export function FleetMapWidget({ mapData, robots }: FleetMapWidgetProps) {
    return (
        <div style={containerStyle}>
            <MultiRobotMapViewer
                mapData={mapData}
                robots={robots}
                showLabels={true}
            />
        </div>
    );
}

const containerStyle: CSSProperties = {
    width: '100%',
    height: '100%',
    overflow: 'hidden'
};

import { Card } from '../../../ui/Card';
import { DataRow } from '../../../ui/DataRow';
import type { CSSProperties } from 'react';

interface PositionWidgetProps {
    robotData: any;
    selectedRobot: string;
}

export function PositionWidget({ robotData, selectedRobot }: PositionWidgetProps) {
    const getYaw = (q: any) => {
        if (!q) return 0;
        const siny_cosp = 2 * (q.w * q.z + q.x * q.y);
        const cosy_cosp = 1 - 2 * (q.y * q.y + q.z * q.z);
        return Math.atan2(siny_cosp, cosy_cosp);
    };

    return (
        <div style={containerStyle}>
            <Card title="Position" icon="📍" loading={!robotData}>
                {robotData && (
                    <>
                        <DataRow
                            label="Robot"
                            value={selectedRobot === 'default' ? 'Main Robot' : selectedRobot.replace('robot', 'Robot ')}
                        />
                        <DataRow
                            label="X"
                            value={robotData.pose?.pose?.position?.x?.toFixed(2) ?? 'N/A'}
                            unit="m"
                        />
                        <DataRow
                            label="Y"
                            value={robotData.pose?.pose?.position?.y?.toFixed(2) ?? 'N/A'}
                            unit="m"
                        />
                        <DataRow
                            label="Yaw"
                            value={(getYaw(robotData.pose?.pose?.orientation) * 180 / Math.PI).toFixed(1)}
                            unit="°"
                        />
                    </>
                )}
            </Card>
        </div>
    );
}

const containerStyle: CSSProperties = {
    width: '100%',
    height: '100%',
    overflow: 'auto'
};

import { Card } from '../../../ui/Card';
import { DataRow } from '../../../ui/DataRow';
import type { CSSProperties } from 'react';

interface VelocityWidgetProps {
    robotData: any;
}

export function VelocityWidget({ robotData }: VelocityWidgetProps) {
    return (
        <div style={containerStyle}>
            <Card title="Velocity" icon="⚡" loading={!robotData}>
                {robotData && (
                    <>
                        <DataRow
                            label="Linear"
                            value={robotData.twist?.twist?.linear?.x?.toFixed(2) ?? '0.00'}
                            unit="m/s"
                        />
                        <DataRow
                            label="Angular"
                            value={robotData.twist?.twist?.angular?.z?.toFixed(2) ?? '0.00'}
                            unit="rad/s"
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

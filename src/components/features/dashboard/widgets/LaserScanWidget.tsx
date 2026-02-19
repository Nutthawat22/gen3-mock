import { Card } from '../../../ui/Card';
import { DataRow } from '../../../ui/DataRow';
import type { CSSProperties } from 'react';

interface LaserScanWidgetProps {
    scanData: any;
}

export function LaserScanWidget({ scanData }: LaserScanWidgetProps) {
    return (
        <div style={containerStyle}>
            <Card title="Laser Scan" icon="🎯" loading={!scanData}>
                {scanData && (
                    <>
                        <DataRow label="Points" value={scanData.ranges?.length ?? 0} />
                        {scanData.ranges && scanData.ranges.length > 0 && (
                            <DataRow
                                label="Min Range"
                                value={getMinRange(scanData.ranges).toFixed(2)}
                                unit="m"
                            />
                        )}
                    </>
                )}
            </Card>
        </div>
    );
}

function getMinRange(ranges: number[]): number {
    let min = Infinity;
    for (let i = 0; i < ranges.length; i++) {
        const r = ranges[i];
        if (r > 0 && r < min) min = r;
    }
    return min === Infinity ? 0 : min;
}

const containerStyle: CSSProperties = {
    width: '100%',
    height: '100%',
    overflow: 'auto'
};

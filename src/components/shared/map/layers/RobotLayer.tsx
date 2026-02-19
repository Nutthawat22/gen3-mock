import React from 'react';
import { Layer, Circle, Arrow } from 'react-konva';

import type { MapMetadata } from '../../../../types/map-editor.types';
import { worldToPixel } from '../../../../utils/mapTransforms';

interface RobotLayerProps {
    pose: { x: number; y: number; yaw: number } | null;
    metadata: MapMetadata | null;
}

export const RobotLayer = React.memo<RobotLayerProps>(({ pose, metadata }) => {
    if (!pose || !metadata) return null;

    const { x, y } = worldToPixel({ x: pose.x, y: pose.y }, metadata);
    const rotationDeg = -pose.yaw * (180 / Math.PI); // Konva rotation is clockwise, ROS is counter-clockwise

    return (
        <Layer>
            <Circle
                x={x}
                y={y}
                radius={8}
                fill="#22c55e" // Green-500
                stroke="white"
                strokeWidth={2}
                shadowColor="black"
                shadowBlur={5}
                shadowOpacity={0.5}
            />
            <Arrow
                x={x}
                y={y}
                points={[0, 0, 15, 0]}
                pointerLength={8}
                pointerWidth={8}
                fill="#22c55e"
                stroke="#22c55e"
                strokeWidth={3}
                rotation={rotationDeg}
            />
        </Layer>
    );
});

import React from 'react';
import { Layer, Group, Circle, Arrow, Text } from 'react-konva';
import type { Waypoint, MapMetadata } from '../../../types/map-editor.types';
import { worldToPixel } from '../../../utils/mapTransforms';

interface WaypointsLayerProps {
    waypoints: Waypoint[];
    metadata: MapMetadata;
    selectedId: string | null;
    onSelect: (id: string) => void;
    onDragMove: (id: string, newPos: { x: number, y: number }) => void; // Pixel coordinates
    onRotate?: (id: string, newAngle: number) => void;
}

export const WaypointsLayer = React.memo<WaypointsLayerProps>(({
    waypoints,
    metadata,
    selectedId,
    onSelect,
}) => {
    return (
        <Layer>
            {waypoints.map((wp) => {
                const { x, y } = worldToPixel(wp.position, metadata);
                const isSelected = selectedId === wp.id;

                // Visual styles
                const color = isSelected ? '#3B82F6' : '#22C55E'; // Blue if selected, Green default

                return (
                    <Group
                        key={wp.id}
                        x={x}
                        y={y}
                        onClick={(e) => {
                            e.cancelBubble = true;
                        }}
                        onDblClick={(e) => {
                            e.cancelBubble = true;
                            onSelect(wp.id);
                        }}
                    >
                        {/* Waypoint Marker */}
                        <Circle
                            radius={2.5}
                            fill={color}
                            stroke="white"
                            strokeWidth={0.5}
                            perfectDrawEnabled={false}
                        />

                        <Arrow
                            points={[0, 0, 8, 0]}
                            pointerLength={2.5}
                            pointerWidth={2.5}
                            fill={color}
                            stroke={color}
                            strokeWidth={1}
                            rotation={-wp.orientation * (180 / Math.PI)}
                        />

                        <Text
                            text={wp.name}
                            y={5} // Moved closer (was 12)
                            offsetX={10}
                            fontSize={10} // Smaller font (was 12)
                            fontStyle="bold"
                            fill="#3B82F6"
                            listening={false}
                        />
                    </Group>
                );
            })}
        </Layer>
    );
});

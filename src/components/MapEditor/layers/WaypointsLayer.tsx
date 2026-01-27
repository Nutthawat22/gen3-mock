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

export const WaypointsLayer: React.FC<WaypointsLayerProps> = ({
    waypoints,
    metadata,
    selectedId,
    onSelect,
    onDragMove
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
                        draggable
                        onClick={(e) => {
                            e.cancelBubble = true;
                            onSelect(wp.id);
                        }}
                        onDragEnd={(e) => {
                            onDragMove(wp.id, { x: e.target.x(), y: e.target.y() });
                        }}
                    >
                        {/* Waypoint Marker */}
                        <Circle
                            radius={2.5}
                            fill={color}
                            stroke="white"
                            strokeWidth={0.5}
                            shadowColor="black"
                            shadowBlur={2}
                            shadowOpacity={0.3}
                        />

                        {/* Orientation Arrow */}
                        {/* Initial rotation is 0 (right). We rotate Group or Arrow? 
                If we rotate group, text rotates too. Better rotate Arrow only.
            */}
                        <Arrow
                            points={[0, 0, 8, 0]} // Shorter arrow
                            pointerLength={2.5}
                            pointerWidth={2.5}
                            fill={color}
                            stroke={color}
                            strokeWidth={1}
                            rotation={/* Convert rad to deg */ -wp.orientation * (180 / Math.PI)}
                        /* NOTE: Konva rotation is clockwise degrees. ROS theta is CCW radians. 
                           So deg = -rad * 180/PI.
                           Also, worldToPixel flips Y, so coordinate system is different.
                           Simple check: Right (0) -> Right. Up (PI/2) -> Up (Negative Y in Canvas).
                           ROS +Y is Up. Canvas +Y is Down.
                           So +Theta (CCW) in ROS means pointing more towards +Y (Up).
                           In Canvas, +Rotation is CW (Down).
                           So YES, we negate the angle.
                        */
                        />

                        {/* Label */}
                        <Text
                            text={wp.name}
                            y={12}
                            offsetX={10} // Centerish
                            fontSize={10}
                            fill="white"
                            shadowColor="black"
                            shadowBlur={2}
                        />
                    </Group>
                );
            })}
        </Layer>
    );
};

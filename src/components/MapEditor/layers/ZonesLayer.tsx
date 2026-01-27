import React from 'react';
import { Layer, Line, Circle, Group } from 'react-konva';
import type { Zone, MapMetadata, Point } from '../../../types/map-editor.types';
import { worldToPixel, pixelToWorld } from '../../../utils/mapTransforms';

interface ZonesLayerProps {
    zones: Zone[];
    metadata: MapMetadata;
    selectedId: string | null;
    onSelect: (id: string) => void;
    onVertexDrag: (zoneId: string, vertexIndex: number, newPos: { x: number, y: number }) => void;
}

export const ZonesLayer: React.FC<ZonesLayerProps> = ({
    zones,
    metadata,
    selectedId,
    onSelect,
    onVertexDrag
}) => {
    return (
        <Layer>
            {zones.map((zone) => {
                const isSelected = selectedId === zone.id;

                // Convert vertices to Points array [x1, y1, x2, y2...]
                const flatPoints: number[] = [];
                zone.polygon.forEach(p => {
                    const { x, y } = worldToPixel(p, metadata);
                    flatPoints.push(x, y);
                });

                // Determine color based on type
                let fillColor = 'rgba(128, 128, 128, 0.3)';
                let strokeColor = 'gray';

                if (zone.type === 'forbidden') {
                    fillColor = 'rgba(239, 68, 68, 0.3)'; // Red
                    strokeColor = '#EF4444';
                } else if (zone.type === 'speed_limit') {
                    fillColor = 'rgba(234, 179, 8, 0.3)'; // Yellow
                    strokeColor = '#EAB308';
                }

                return (
                    <Group
                        key={zone.id}
                        onClick={(e) => {
                            e.cancelBubble = true;
                            onSelect(zone.id);
                        }}
                    >
                        <Line
                            points={flatPoints}
                            closed
                            fill={fillColor}
                            stroke={isSelected ? '#3B82F6' : strokeColor}
                            strokeWidth={isSelected ? 2 : 1}
                        />

                        {/* If selected, show drag handles for vertices */}
                        {isSelected && zone.polygon.map((p, index) => {
                            const { x, y } = worldToPixel(p, metadata);
                            return (
                                <Circle
                                    key={index}
                                    x={x}
                                    y={y}
                                    radius={2.5}
                                    fill="white"
                                    stroke="#3B82F6"
                                    strokeWidth={1}
                                    draggable
                                    onDragMove={(e) => {
                                        // Update logic
                                        // This might be high frequency, handled by parent
                                    }}
                                    onDragEnd={(e) => {
                                        onVertexDrag(zone.id, index, { x: e.target.x(), y: e.target.y() });
                                    }}
                                />
                            );
                        })}
                    </Group>
                );
            })}
        </Layer>
    );
};

import React from 'react';
import { Layer, Line, Arrow, Group } from 'react-konva';
import type { Path, MapMetadata, Waypoint } from '../../../types/map-editor.types';
import { worldToPixel } from '../../../utils/mapTransforms';

interface PathsLayerProps {
    paths: Path[];
    waypoints: Waypoint[];
    metadata: MapMetadata;
    selectedId: string | null;
    onSelect: (id: string) => void;
}

export const PathsLayer: React.FC<PathsLayerProps> = ({
    paths,
    waypoints,
    metadata,
    selectedId,
    onSelect
}) => {
    return (
        <Layer>
            {paths.map((path) => {
                // Collect points from waypoints
                const points: number[] = [];
                path.waypoints.forEach(wpId => {
                    const wp = waypoints.find(w => w.id === wpId);
                    if (wp) {
                        const { x, y } = worldToPixel(wp.position, metadata);
                        points.push(x, y);
                    }
                });

                if (points.length < 2) return null;

                const isSelected = selectedId === path.id;
                const color = isSelected ? '#3B82F6' : '#EAB308'; // Blue if selected, Yellow/Orange default

                return (
                    <Group
                        key={path.id}
                        onClick={(e) => {
                            e.cancelBubble = true;
                            onSelect(path.id);
                        }}
                        onTap={(e) => {
                            e.cancelBubble = true;
                            onSelect(path.id);
                        }}
                    >
                        <Line
                            points={points}
                            stroke={color}
                            strokeWidth={2}
                            lineCap="round"
                            lineJoin="round"
                            opacity={0.8}
                            hitStrokeWidth={15} // Make it easier to click
                        />
                        {/* Add arrows for direction? Optional/TODO */}
                    </Group>
                );
            })}
        </Layer>
    );
};

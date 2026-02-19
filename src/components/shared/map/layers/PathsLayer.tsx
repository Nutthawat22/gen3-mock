import React from 'react';
import { Layer, Path as KonvaPath, Group, Circle, Line as KonvaLine } from 'react-konva';
import type { Path, MapMetadata, Waypoint } from '../../../../types/map-editor.types';
import { worldToPixel, pixelToWorld } from '../../../../utils/mapTransforms';

interface PathsLayerProps {
    paths: Path[];
    waypoints: Waypoint[];
    metadata: MapMetadata;
    selectedId: string | null;
    onSelect: (id: string) => void;
    showControls?: boolean;
    onControlPointDrag?: (pathId: string, segmentIndex: number, controlIndex: 0 | 1, pos: { x: number, y: number }) => void;
}

export const PathsLayer = React.memo<PathsLayerProps>(({
    paths,
    waypoints,
    metadata,
    selectedId,
    onSelect,
    showControls,
    onControlPointDrag
}) => {
    return (
        <Layer>
            {paths.map((path) => {
                const pathWaypoints = path.waypoints
                    .map(id => waypoints.find(w => w.id === id))
                    .filter((w): w is Waypoint => !!w);

                if (pathWaypoints.length < 2) return null;

                const isSelected = selectedId === path.id;
                const color = isSelected ? '#3B82F6' : '#EAB308';

                // --- Generate SVG Path Data ---
                let d = '';
                const start = worldToPixel(pathWaypoints[0].position, metadata);
                d += `M ${start.x} ${start.y}`;

                for (let i = 0; i < pathWaypoints.length - 1; i++) {
                    // const p1 = pathWaypoints[i]; // Unused
                    const p2 = pathWaypoints[i + 1];
                    // const p1Px = worldToPixel(p1.position, metadata); // Unused
                    const p2Px = worldToPixel(p2.position, metadata);

                    if (showControls && path.controls && path.controls[i]) {
                        // Use explicit control points
                        const [c1, c2] = path.controls[i];
                        const c1Px = worldToPixel(c1, metadata);
                        const c2Px = worldToPixel(c2, metadata);
                        d += ` C ${c1Px.x} ${c1Px.y} ${c2Px.x} ${c2Px.y} ${p2Px.x} ${p2Px.y}`;
                    } else {
                        // Linear
                        d += ` L ${p2Px.x} ${p2Px.y}`;
                    }
                }

                return (
                    <Group
                        key={path.id}
                        onClick={(e) => { e.cancelBubble = true; onSelect(path.id); }}
                        onTap={(e) => { e.cancelBubble = true; onSelect(path.id); }}
                    >
                        {/* Main Path Line */}
                        <KonvaPath
                            data={d}
                            stroke={color}
                            strokeWidth={2}
                            lineCap="round"
                            lineJoin="round"
                            opacity={0.8}
                            hitStrokeWidth={15}
                        />

                        {/* Control Handles (Only if selected and "Edit Curve" enabled) */}
                        {isSelected && showControls && pathWaypoints.map((wp, i) => {
                            if (i >= pathWaypoints.length - 1) return null; // Last point starts no segment

                            const p1Px = worldToPixel(wp.position, metadata);
                            const nextWp = pathWaypoints[i + 1];
                            const p2Px = worldToPixel(nextWp.position, metadata);

                            // Get or calculate default controls
                            let c1 = { x: 0, y: 0 };
                            let c2 = { x: 0, y: 0 };

                            if (path.controls && path.controls[i]) {
                                c1 = path.controls[i][0];
                                c2 = path.controls[i][1];
                            } else {
                                // Default: 1/3 and 2/3 along the line
                                c1 = { x: wp.position.x + (nextWp.position.x - wp.position.x) / 3, y: wp.position.y + (nextWp.position.y - wp.position.y) / 3 };
                                c2 = { x: wp.position.x + 2 * (nextWp.position.x - wp.position.x) / 3, y: wp.position.y + 2 * (nextWp.position.y - wp.position.y) / 3 };
                            }

                            const c1Px = worldToPixel(c1, metadata);
                            const c2Px = worldToPixel(c2, metadata);

                            return (
                                <Group key={`segment-${i}-controls`}>
                                    {/* Lines connecting handles to anchors */}
                                    <KonvaLine points={[p1Px.x, p1Px.y, c1Px.x, c1Px.y]} stroke="white" strokeWidth={1} dash={[2, 2]} opacity={0.5} />
                                    <KonvaLine points={[p2Px.x, p2Px.y, c2Px.x, c2Px.y]} stroke="white" strokeWidth={1} dash={[2, 2]} opacity={0.5} />

                                    {/* Handle 1 */}
                                    <Circle
                                        x={c1Px.x}
                                        y={c1Px.y}
                                        radius={4}
                                        fill="white"
                                        stroke={color}
                                        strokeWidth={1}
                                        draggable
                                        onDragMove={(e) => {
                                            const stage = e.target.getStage();
                                            if (!stage) return;
                                            // prevent propagation?
                                            e.cancelBubble = true;

                                            const newPx = { x: e.target.x(), y: e.target.y() };
                                            const newWorld = pixelToWorld(newPx, metadata);

                                            // We defer the actual update to parent via callback
                                            // But for smooth dragging konva handles it visually
                                            if (onControlPointDrag) {
                                                onControlPointDrag(path.id, i, 0, newWorld);
                                            }
                                        }}
                                        onClick={(e) => e.cancelBubble = true}
                                    />

                                    {/* Handle 2 */}
                                    <Circle
                                        x={c2Px.x}
                                        y={c2Px.y}
                                        radius={4}
                                        fill="white"
                                        stroke={color}
                                        strokeWidth={1}
                                        draggable
                                        onDragMove={(e) => {
                                            e.cancelBubble = true;
                                            const newPx = { x: e.target.x(), y: e.target.y() };
                                            const newWorld = pixelToWorld(newPx, metadata);
                                            if (onControlPointDrag) {
                                                onControlPointDrag(path.id, i, 1, newWorld);
                                            }
                                        }}
                                        onClick={(e) => e.cancelBubble = true}
                                    />
                                </Group>
                            );
                        })}
                    </Group>
                );
            })}
        </Layer>
    );
});

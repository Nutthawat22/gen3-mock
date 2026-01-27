import React, { useRef, useState } from 'react';
import { Stage } from 'react-konva';
import Konva from 'konva';
import type { MapMetadata, EditorMode, Waypoint, Path, Zone } from '../../types/map-editor.types';
import { MapLayer } from './layers/MapLayer';
import { WaypointsLayer } from './layers/WaypointsLayer';
import { PathsLayer } from './layers/PathsLayer';
import { ZonesLayer } from './layers/ZonesLayer';

interface MapCanvasProps {
    image: string | null;
    metadata: MapMetadata | null;
    mode: EditorMode;
    waypoints: Waypoint[];
    paths: Path[];
    zones: Zone[];
    selectedId: string | null;
    onWaypointSelect: (id: string) => void;
    onWaypointDrag: (id: string, pos: { x: number, y: number }) => void;
    onPathSelect: (id: string) => void;
    onZoneSelect: (id: string) => void;
    onZoneVertexDrag: (id: string, idx: number, pos: { x: number, y: number }) => void;
    // Granular events for drag-to-rotate
    onMouseDown: (e: Konva.KonvaEventObject<MouseEvent>) => void;
    onMouseMove: (e: Konva.KonvaEventObject<MouseEvent>) => void;
    onMouseUp: (e: Konva.KonvaEventObject<MouseEvent>) => void;
}

export const MapCanvas: React.FC<MapCanvasProps> = ({
    image,
    metadata,
    mode,
    waypoints,
    paths,
    zones,
    selectedId,
    onWaypointSelect,
    onWaypointDrag,
    onPathSelect,
    onZoneSelect,
    onZoneVertexDrag,
    onMouseDown,
    onMouseMove,
    onMouseUp
}) => {
    const stageRef = useRef<Konva.Stage>(null);
    const [scale, setScale] = useState(1);
    const [position, setPosition] = useState({ x: 0, y: 0 });

    // Auto-fit map when loaded
    React.useEffect(() => {
        if (metadata && metadata.width > 0 && metadata.height > 0) {
            const stageWidth = window.innerWidth - 300;
            const stageHeight = window.innerHeight;

            const scaleX = (stageWidth - 40) / metadata.width; // 20px padding
            const scaleY = (stageHeight - 40) / metadata.height;

            const fitScale = Math.min(scaleX, scaleY);

            // Center the map
            const newX = (stageWidth - metadata.width * fitScale) / 2;
            const newY = (stageHeight - metadata.height * fitScale) / 2;

            setScale(fitScale);
            setPosition({ x: newX, y: newY });
        }
    }, [metadata]);

    if (!image || !metadata) {
        return (
            <div className="flex items-center justify-center w-full h-full text-gray-500 bg-gray-900">
                No Map Loaded
            </div>
        );
    }

    // Handle Zoom with Wheel
    const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
        e.evt.preventDefault();
        const scaleBy = 1.1;
        const stage = stageRef.current;
        if (!stage) return;

        const oldScale = stage.scaleX();
        const pointer = stage.getPointerPosition();

        if (!pointer) return;

        const mousePointTo = {
            x: (pointer.x - stage.x()) / oldScale,
            y: (pointer.y - stage.y()) / oldScale,
        };

        const newScale = e.evt.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy;

        // Limit zoom
        if (newScale < 0.1 || newScale > 10) return;

        setScale(newScale);

        const newPos = {
            x: pointer.x - mousePointTo.x * newScale,
            y: pointer.y - mousePointTo.y * newScale,
        };

        setPosition(newPos);
    };

    return (
        <div className="w-full h-full bg-gray-900 overflow-hidden relative">
            <Stage
                width={window.innerWidth - 300}
                height={window.innerHeight}
                scaleX={scale}
                scaleY={scale}
                x={position.x}
                y={position.y}
                draggable={mode === 'pan'}
                onWheel={handleWheel}
                ref={stageRef}
                onMouseDown={onMouseDown}
                onMouseMove={onMouseMove}
                onMouseUp={onMouseUp}
                onDragEnd={(e) => {
                    if (e.target === stageRef.current) {
                        setPosition({ x: e.target.x(), y: e.target.y() });
                    }
                }}
                // Change cursor based on mode
                style={{ cursor: mode === 'pan' ? 'grab' : 'crosshair' }}
            >
                <MapLayer image={image} metadata={metadata} />

                <PathsLayer
                    paths={paths}
                    waypoints={waypoints}
                    metadata={metadata}
                    selectedId={selectedId}
                    onSelect={onPathSelect}
                />

                <WaypointsLayer
                    waypoints={waypoints}
                    metadata={metadata}
                    selectedId={selectedId}
                    onSelect={onWaypointSelect}
                    onDragMove={onWaypointDrag}
                />

                <ZonesLayer
                    zones={zones}
                    metadata={metadata}
                    selectedId={selectedId}
                    onSelect={onZoneSelect}
                    onVertexDrag={onZoneVertexDrag}
                />

            </Stage>

            {/* Zoom Controls Overlay */}
            <div className="absolute bottom-4 right-4 flex gap-2 pointer-events-none">
                <div className="bg-gray-800 text-white px-2 py-1 rounded opacity-80 text-xs shadow">
                    Zoom: {(scale * 100).toFixed(0)}%
                </div>
            </div>
        </div>
    );
};

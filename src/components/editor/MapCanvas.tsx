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

    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({
        width: window.innerWidth - 320 - 48,
        height: window.innerHeight - 56 - 48
    });

    React.useEffect(() => {
        const handleResize = () => {
            setDimensions({
                width: window.innerWidth - 320 - 48,
                height: window.innerHeight - 56 - 48
            });
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    React.useEffect(() => {
        if (metadata && metadata.width > 0 && metadata.height > 0) {
            const stageWidth = dimensions.width;
            const stageHeight = dimensions.height;

            const scaleX = (stageWidth - 40) / metadata.width;
            const scaleY = (stageHeight - 40) / metadata.height;

            const fitScale = Math.min(scaleX, scaleY) * 0.8;

            const newX = (stageWidth - metadata.width * fitScale) / 2;
            const newY = (stageHeight - metadata.height * fitScale) / 2;

            setScale(fitScale);
            setPosition({ x: newX, y: newY });
        }
    }, [metadata, dimensions.width, dimensions.height]);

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

        if (newScale < 0.1 || newScale > 10) return;

        setScale(newScale);

        const newPos = {
            x: pointer.x - mousePointTo.x * newScale,
            y: pointer.y - mousePointTo.y * newScale,
        };

        setPosition(newPos);
    };

    return (
        <div ref={containerRef} className="w-full h-full bg-gray-900 overflow-hidden relative">
            <Stage
                width={dimensions.width}
                height={dimensions.height}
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
        </div>
    );
};

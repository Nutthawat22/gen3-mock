import React, { useRef, useState } from 'react';
import { Stage } from 'react-konva';
import Konva from 'konva';
import type { MapMetadata, EditorMode, Waypoint, Path, Zone } from '../../../types/map-editor.types';
import { MapLayer } from './layers/MapLayer';
import { WaypointsLayer } from './layers/WaypointsLayer';
import { PathsLayer } from './layers/PathsLayer';
import { ZonesLayer } from './layers/ZonesLayer';
import { RobotLayer } from './layers/RobotLayer';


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
    onZoneVertexDrag: (id: string, index: number, pxPos: { x: number, y: number }) => void;
    onControlPointDrag?: (pathId: string, segmentIndex: number, controlIndex: 0 | 1, pos: { x: number, y: number }) => void;
    onMouseDown: (e: Konva.KonvaEventObject<MouseEvent>) => void;
    onMouseMove: (e: Konva.KonvaEventObject<MouseEvent>) => void;
    onMouseUp: (e: Konva.KonvaEventObject<MouseEvent>) => void;
    // Brush props
    brushSize: number;
    brushValue: number;
    onMapImageUpdate: (url: string) => void;
    // Robot Visualization
    robotPose?: { x: number; y: number; yaw: number } | null;
    showControls?: boolean;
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
    onControlPointDrag,
    onMouseDown,
    onMouseMove,
    onMouseUp,
    brushSize,
    brushValue,
    onMapImageUpdate,
    robotPose,
    showControls
}) => {
    const stageRef = useRef<Konva.Stage>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [drawVersion, setDrawVersion] = useState(0);
    const [scale, setScale] = useState(1);
    const [position, setPosition] = useState({ x: 0, y: 0 });

    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({
        width: window.innerWidth - 448 - 48,
        height: window.innerHeight - 56 - 80
    });

    React.useEffect(() => {
        const handleResize = () => {
            setDimensions({
                width: window.innerWidth - 448 - 48,
                height: window.innerHeight - 56 - 80
            });
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    React.useEffect(() => {
        if (metadata && metadata.width > 0 && metadata.height > 0) {
            // ... existing scale logic ...
            const stageWidth = dimensions.width;
            const stageHeight = dimensions.height;

            const scaleX = (stageWidth - 20) / metadata.width;
            const scaleY = (stageHeight - 20) / metadata.height;

            const fitScale = Math.min(scaleX, scaleY) * 0.95;

            const newX = (stageWidth - metadata.width * fitScale) / 2;
            const newY = (stageHeight - metadata.height * fitScale) / 2;

            setScale(fitScale);
            setPosition({ x: newX, y: newY });
        }
    }, [metadata?.image, dimensions.width, dimensions.height]);

    // Initialize Canvas Buffer
    React.useEffect(() => {
        if (image && metadata && metadata.width > 0 && metadata.height > 0) {
            const canvas = document.createElement('canvas');
            canvas.width = metadata.width;
            canvas.height = metadata.height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                const img = new window.Image();
                img.onload = () => {
                    ctx.drawImage(img, 0, 0);
                    canvasRef.current = canvas;
                };
                img.src = image;
            }
        }
    }, [image, metadata]);

    // Brush Drawing Function
    const drawLastPos = useRef<{ x: number, y: number } | null>(null);

    const handleBrushDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
        if (mode !== 'brush' || !canvasRef.current) {
            onMouseDown(e);
            return;
        }
        const stage = e.target.getStage();
        if (!stage) return;

        const pointer = stage.getRelativePointerPosition();
        if (!pointer) return;

        drawLastPos.current = { x: pointer.x, y: pointer.y };
        performDraw(pointer.x, pointer.y);
    };

    const handleBrushMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
        if (mode !== 'brush' || !canvasRef.current) {
            onMouseMove(e);
            return;
        }

        // Check if left mouse button is down (buttons === 1)
        if (e.evt.buttons !== 1) return;

        const stage = e.target.getStage();
        if (!stage) return;

        const pointer = stage.getRelativePointerPosition();
        if (!pointer) return;

        if (drawLastPos.current) {
            // Interpolate? For now just simple line or point
            performDraw(pointer.x, pointer.y);
        }
        drawLastPos.current = { x: pointer.x, y: pointer.y };
    };

    const handleBrushUp = (e: Konva.KonvaEventObject<MouseEvent>) => {
        if (mode !== 'brush') {
            onMouseUp(e);
            return;
        }
        drawLastPos.current = null;
        if (canvasRef.current && onMapImageUpdate) {
            onMapImageUpdate(canvasRef.current.toDataURL());
        }
    };

    const performDraw = (x: number, y: number) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Disable anti-aliasing for sharp edges
        ctx.imageSmoothingEnabled = false;

        ctx.fillStyle = brushValue === 0 ? 'black' : 'white';
        // Draw square pixel(s) centered on the coordinate
        // Round coordinates to ensure we hit exact pixels
        const size = Math.floor(brushSize);
        const startX = Math.round(x - size / 2);
        const startY = Math.round(y - size / 2);

        ctx.fillRect(startX, startY, size, size);

        // Force update of layer?
        // Force update by incrementing version
        setDrawVersion(v => v + 1);
    };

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
                onMouseDown={handleBrushDown}
                onMouseMove={handleBrushMove}
                onMouseUp={handleBrushUp}
                onDragEnd={(e) => {
                    if (e.target === stageRef.current) {
                        setPosition({ x: e.target.x(), y: e.target.y() });
                    }
                }}
                style={{ cursor: mode === 'pan' ? 'grab' : mode === 'brush' ? 'crosshair' : 'crosshair' }}
            >
                <MapLayer image={image} imageRef={canvasRef.current} metadata={metadata} version={drawVersion} />

                <PathsLayer
                    paths={paths}
                    waypoints={waypoints}
                    metadata={metadata}
                    selectedId={selectedId}
                    onSelect={onPathSelect}
                    showControls={showControls}
                    onControlPointDrag={onControlPointDrag}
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

                <RobotLayer
                    pose={robotPose || null}
                    metadata={metadata}
                />

            </Stage>
        </div>
    );
};

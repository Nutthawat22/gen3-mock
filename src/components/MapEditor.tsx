import React, { useRef, useEffect, useState } from 'react';
import { useMapEditor } from '../hooks/useMapEditor';

interface MapEditorProps {
    mapData: any; // nav_msgs/OccupancyGrid
    rosbridgeUrl: string;
}

export const MapEditor: React.FC<MapEditorProps> = ({ mapData, rosbridgeUrl }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const wrapperRef = useRef<HTMLDivElement>(null);
    const [tool, setTool] = useState<'pan' | 'brush' | 'eraser'>('pan');
    const [scale, setScale] = useState(3); // Default zoom 3x for visibility
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    const [isDrawing, setIsDrawing] = useState(false);
    const [brushSize, setBrushSize] = useState(2); // In pixels
    const lastPosRef = useRef<{ x: number, y: number } | null>(null);

    // Use our custom hook for ROS logic
    const { gridToImageData, publishEditedMap, saveEditedMap } = useMapEditor(rosbridgeUrl);

    // Keep a local copy of ImageData to manipulate
    const imageDataRef = useRef<ImageData | null>(null);

    // Initialize Canvas with Map Data
    useEffect(() => {
        if (!mapData || !canvasRef.current) return;

        const ctx = canvasRef.current.getContext('2d');
        if (!ctx) return;

        // Convert ROS message to ImageData
        const imgData = gridToImageData(mapData);
        if (imgData) {
            imageDataRef.current = imgData;
            canvasRef.current.width = imgData.width;
            canvasRef.current.height = imgData.height;
            setDimensions({ width: imgData.width, height: imgData.height });
            ctx.putImageData(imgData, 0, 0);
        }
    }, [mapData, gridToImageData]);

    // ==========================================
    // Custom Drawing Logic (Bresenham's Line)
    // ==========================================
    const drawPixel = (x: number, y: number, isEraser: boolean) => {
        if (!imageDataRef.current || !canvasRef.current) return;

        const { width, height, data } = imageDataRef.current;

        // Bounds check
        if (x < 0 || x >= width || y < 0 || y >= height) return;

        const index = (y * width + x) * 4;

        // Set color (Hard-coded Black/White for occupied/free)
        // Eraser = Free (White), Brush = Occupied (Black)
        // Or maybe Eraser = Unknown (Gray)? Usually eraser clears obstacles -> Free.

        if (isEraser) {
            // White (Free)
            data[index] = 255;     // R
            data[index + 1] = 255; // G
            data[index + 2] = 255; // B
            data[index + 3] = 255; // A
        } else {
            // Black (Occupied)
            data[index] = 0;
            data[index + 1] = 0;
            data[index + 2] = 0;
            data[index + 3] = 255;
        }
    };

    const drawLine = (x0: number, y0: number, x1: number, y1: number, isEraser: boolean) => {
        const dx = Math.abs(x1 - x0);
        const dy = Math.abs(y1 - y0);
        const sx = (x0 < x1) ? 1 : -1;
        const sy = (y0 < y1) ? 1 : -1;
        let err = dx - dy;

        while (true) {
            // Draw a "brush" (square) around the point
            const halfSize = Math.floor(brushSize / 2);
            for (let bx = -halfSize; bx <= halfSize; bx++) {
                for (let by = -halfSize; by <= halfSize; by++) {
                    drawPixel(x0 + bx, y0 + by, isEraser);
                }
            }

            if (x0 === x1 && y0 === y1) break;
            const e2 = 2 * err;
            if (e2 > -dy) { err -= dy; x0 += sx; }
            if (e2 < dx) { err += dx; y0 += sy; }
        }
    };

    // ==========================================
    // Mouse Events
    // ==========================================
    const getCanvasCoordinates = (e: React.MouseEvent) => {
        if (!canvasRef.current) return { x: 0, y: 0 };
        const rect = canvasRef.current.getBoundingClientRect();
        // Calculate position relative to canvas, accounting for CSS scale if any
        // Since we are using native scroll/scale, the canvas resolution is 1:1 with map pixels
        // But it might be displayed scaled via CSS transform or width/height styles.
        // For now, assume 1:1 display or basic scaling.

        // Actually, if we use CSS transform for zoom, clientX/Y needs to be mapped back.
        const scaleX = canvasRef.current.width / rect.width;
        const scaleY = canvasRef.current.height / rect.height;

        return {
            x: Math.floor((e.clientX - rect.left) * scaleX),
            y: Math.floor((e.clientY - rect.top) * scaleY)
        };
    };

    const handleMouseDown = (e: React.MouseEvent) => {
        if (tool === 'pan') return;
        setIsDrawing(true);
        const { x, y } = getCanvasCoordinates(e);
        lastPosRef.current = { x, y };

        // Draw initial dot
        drawLine(x, y, x, y, tool === 'eraser');
        updateCanvasDisplay();
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isDrawing || tool === 'pan' || !lastPosRef.current) return;

        const { x, y } = getCanvasCoordinates(e);

        // Draw line from last pos to current pos
        drawLine(lastPosRef.current.x, lastPosRef.current.y, x, y, tool === 'eraser');
        lastPosRef.current = { x, y };

        updateCanvasDisplay();
    };

    const handleMouseUp = () => {
        setIsDrawing(false);
        lastPosRef.current = null;
    };

    const updateCanvasDisplay = () => {
        if (!canvasRef.current || !imageDataRef.current) return;
        const ctx = canvasRef.current.getContext('2d');
        if (!ctx) return;
        ctx.putImageData(imageDataRef.current, 0, 0);
    };

    // ==========================================
    // Save Action
    // ==========================================
    const handleSave = () => {
        if (!mapData || !imageDataRef.current) return;
        const mapName = prompt("Enter name to save edited map:", "edited_map");
        if (!mapName) return;

        // 1. Publish to /edited_map
        publishEditedMap(mapData, imageDataRef.current);

        // 2. Call service
        setTimeout(() => {
            saveEditedMap(mapName);
        }, 500); // Wait a bit for publication to propagate
    };

    return (
        <div className="flex flex-col h-full bg-gray-900 text-white p-4">
            {/* Toolbar */}
            <div className="flex gap-4 mb-4 items-center bg-gray-800 p-2 rounded">
                <div className="flex gap-2">
                    <button
                        onClick={() => setTool('pan')}
                        className={`px-3 py-1 rounded ${tool === 'pan' ? 'bg-blue-600' : 'bg-gray-700'}`}
                    >
                        ✋ Pan
                    </button>
                    <button
                        onClick={() => setTool('brush')}
                        className={`px-3 py-1 rounded ${tool === 'brush' ? 'bg-blue-600' : 'bg-gray-700'}`}
                    >
                        🖌️ Brush
                    </button>
                    <button
                        onClick={() => setTool('eraser')}
                        className={`px-3 py-1 rounded ${tool === 'eraser' ? 'bg-blue-600' : 'bg-gray-700'}`}
                    >
                        🧽 Eraser
                    </button>
                </div>

                <div className="w-px h-6 bg-gray-600 mx-2"></div>

                <div className="flex items-center gap-2">
                    <span>Size:</span>
                    <input
                        type="range"
                        min="1"
                        max="10"
                        value={brushSize}
                        onChange={(e) => setBrushSize(parseInt(e.target.value))}
                        className="w-24"
                    />
                    <span>{brushSize}px</span>
                </div>

                <div className="w-px h-6 bg-gray-600 mx-2"></div>

                <div className="flex items-center gap-2">
                    <button onClick={() => setScale(s => Math.max(0.5, s - 0.5))} className="px-2 bg-gray-700 rounded hover:bg-gray-600">-</button>
                    <span className="w-12 text-center">{Math.round(scale * 100)}%</span>
                    <button onClick={() => setScale(s => Math.min(10, s + 0.5))} className="px-2 bg-gray-700 rounded hover:bg-gray-600">+</button>
                </div>

                <div className="w-px h-6 bg-gray-600 mx-2"></div>

                <button
                    onClick={handleSave}
                    className="px-4 py-1 bg-green-600 hover:bg-green-500 rounded font-bold ml-auto"
                >
                    💾 Save Changes
                </button>
            </div>

            {/* Editor Area (Scrollable/Pannable) */}
            <div
                ref={wrapperRef}
                className={`flex-1 overflow-auto border border-gray-700 relative bg-gray-950 ${tool === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'}`}
                // Basic drag-to-scroll for "Pan" mode
                onMouseDown={() => {
                    if (tool !== 'pan' || !wrapperRef.current) return;
                    // Simple drag scroll implementation could go here
                    // For now rely on native scrollbars
                }}
            >
                <canvas
                    ref={canvasRef}
                    className="block mx-auto bg-checkerboard" // Add checkerboard pattern in CSS if possible
                    style={{
                        imageRendering: 'pixelated',
                        width: dimensions.width > 0 ? dimensions.width * scale : 'auto',
                        height: dimensions.height > 0 ? dimensions.height * scale : 'auto'
                    }}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                />
            </div>

            <div className="text-xs text-gray-500 mt-1">
                Zoom: Browser Zoom or Native Scrollbars. image-rendering: pixelated active.
            </div>
        </div>
    );
};

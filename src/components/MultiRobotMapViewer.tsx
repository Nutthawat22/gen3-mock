import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

interface OccupancyGrid {
    info: {
        resolution: number;
        width: number;
        height: number;
        origin: {
            position: { x: number; y: number; z: number };
            orientation: { x: number; y: number; z: number; w: number };
        };
    };
    data: number[] | Int8Array;
}

interface RobotPose {
    id: string;
    name: string;
    x: number;
    y: number;
    yaw: number;
    color: string;
}

interface MultiRobotMapViewerProps {
    mapData: OccupancyGrid | null;
    robots: RobotPose[];
    showLabels?: boolean;
}

export function MultiRobotMapViewer({
    mapData,
    robots,
    showLabels = true
}: MultiRobotMapViewerProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(2);
    const [autoFit, setAutoFit] = useState(true);
    const [renderError, setRenderError] = useState<string>('');
    const [hoveredRobot, setHoveredRobot] = useState<string | null>(null);

    useEffect(() => {
        if (!mapData || !canvasRef.current || !containerRef.current) {
            setRenderError('No map data');
            return;
        }

        const canvas = canvasRef.current;
        const container = containerRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            setRenderError('Cannot get canvas context');
            return;
        }

        try {
            const { width, height, resolution, origin } = mapData.info;

            // Calculate scale
            let renderScale = scale;
            if (autoFit) {
                const containerWidth = container.clientWidth;
                const containerHeight = container.clientHeight;
                const scaleX = containerWidth / width;
                const scaleY = containerHeight / height;
                renderScale = Math.min(scaleX, scaleY) * 0.95;
            }

            canvas.width = width * renderScale;
            canvas.height = height * renderScale;

            // Clear canvas
            ctx.fillStyle = '#2a2a2a';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Render map
            const imageData = ctx.createImageData(width, height);
            const data = mapData.data;

            for (let i = 0; i < data.length; i++) {
                const value = data[i];
                const pixelIndex = i * 4;

                let color;
                if (value < 0) {
                    color = [100, 100, 100]; // Unknown
                } else if (value === 0) {
                    color = [255, 255, 255]; // Free
                } else {
                    const intensity = Math.max(0, 255 - (value * 2.55));
                    color = [intensity, intensity, intensity]; // Occupied
                }

                imageData.data[pixelIndex] = color[0];
                imageData.data[pixelIndex + 1] = color[1];
                imageData.data[pixelIndex + 2] = color[2];
                imageData.data[pixelIndex + 3] = 255;
            }

            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = width;
            tempCanvas.height = height;
            const tempCtx = tempCanvas.getContext('2d');
            if (!tempCtx) return;

            tempCtx.putImageData(imageData, 0, 0);

            // Draw map (flipped for ROS convention)
            ctx.save();
            ctx.scale(renderScale, -renderScale);
            ctx.translate(0, -height);
            ctx.drawImage(tempCanvas, 0, 0);
            ctx.restore();

            // Draw all robots
            robots.forEach((robot) => {
                const robotX = (robot.x - origin.position.x) / resolution * renderScale;
                const robotY = canvas.height - ((robot.y - origin.position.y) / resolution * renderScale);
                const robotRadius = (0.2 / resolution) * renderScale;
                const directionLength = (0.4 / resolution) * renderScale;

                // Robot circle
                ctx.fillStyle = robot.color;
                ctx.strokeStyle = hoveredRobot === robot.id ? '#ffffff' : robot.color;
                ctx.lineWidth = hoveredRobot === robot.id ? 3 : 2;

                ctx.beginPath();
                ctx.arc(robotX, robotY, robotRadius, 0, 2 * Math.PI);
                ctx.fill();
                ctx.stroke();

                // Direction indicator
                const endX = robotX + Math.cos(robot.yaw) * directionLength;
                const endY = robotY - Math.sin(robot.yaw) * directionLength;

                ctx.strokeStyle = robot.color;
                ctx.lineWidth = Math.max(2, robotRadius / 3);
                ctx.beginPath();
                ctx.moveTo(robotX, robotY);
                ctx.lineTo(endX, endY);
                ctx.stroke();

                // Robot label
                if (showLabels) {
                    ctx.fillStyle = robot.color;
                    ctx.font = `bold ${Math.max(12, robotRadius)}px monospace`;
                    ctx.textAlign = 'center';
                    ctx.fillText(robot.name, robotX, robotY - robotRadius - 10);
                }
            });

            setRenderError('');
        } catch (err) {
            console.error('Map render error:', err);
            setRenderError('Render error: ' + err);
        }
    }, [mapData, robots, scale, autoFit, hoveredRobot, showLabels]);

    const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!canvasRef.current || !mapData) return;

        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        // Check if hovering over any robot
        const { resolution, origin } = mapData.info;
        let renderScale = scale;
        if (autoFit) {
            const containerWidth = containerRef.current?.clientWidth || 0;
            const containerHeight = containerRef.current?.clientHeight || 0;
            const scaleX = containerWidth / mapData.info.width;
            const scaleY = containerHeight / mapData.info.height;
            renderScale = Math.min(scaleX, scaleY) * 0.95;
        }

        let found = null;
        for (const robot of robots) {
            const robotX = (robot.x - origin.position.x) / resolution * renderScale;
            const robotY = canvas.height - ((robot.y - origin.position.y) / resolution * renderScale);
            const robotRadius = (0.2 / resolution) * renderScale;

            const dist = Math.sqrt((mouseX - robotX) ** 2 + (mouseY - robotY) ** 2);
            if (dist < robotRadius) {
                found = robot.id;
                break;
            }
        }

        setHoveredRobot(found);
    };

    return (
        <div style={containerStyle}>
            <div style={headerStyle}>
                <div>
                    <h3 style={{ margin: 0 }}>🗺️ Fleet Map View</h3>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                        {robots.length} robot{robots.length !== 1 ? 's' : ''} tracked
                    </div>
                </div>
                <div style={controlsStyle}>
                    <button
                        onClick={() => setAutoFit(!autoFit)}
                        style={{ ...buttonStyle, backgroundColor: autoFit ? '#10b981' : '#334155' }}
                    >
                        {autoFit ? '📐 Auto' : '🔒 Manual'}
                    </button>
                    {!autoFit && (
                        <>
                            <button onClick={() => setScale(s => Math.max(0.5, s - 0.5))} style={buttonStyle}>-</button>
                            <span style={{ margin: '0 10px', fontSize: '14px' }}>{scale}x</span>
                            <button onClick={() => setScale(s => Math.min(10, s + 0.5))} style={buttonStyle}>+</button>
                        </>
                    )}
                </div>
            </div>

            {renderError && <div style={errorStyle}>⚠️ {renderError}</div>}

            {mapData ? (
                <>
                    <div ref={containerRef} style={mapContainerStyle}>
                        <canvas
                            ref={canvasRef}
                            style={canvasStyle}
                            onMouseMove={handleMouseMove}
                            onMouseLeave={() => setHoveredRobot(null)}
                        />
                    </div>

                    {/* Robot Legend */}
                    {robots.length > 0 && (
                        <div style={legendStyle}>
                            {robots.map((robot) => (
                                <div
                                    key={robot.id}
                                    style={{
                                        ...legendItemStyle,
                                        opacity: hoveredRobot === robot.id || hoveredRobot === null ? 1 : 0.5
                                    }}
                                >
                                    <div style={{
                                        width: '12px',
                                        height: '12px',
                                        borderRadius: '50%',
                                        backgroundColor: robot.color
                                    }} />
                                    <span>{robot.name}</span>
                                    <span style={{ fontSize: '10px', color: '#64748b' }}>
                                        ({robot.x.toFixed(1)}, {robot.y.toFixed(1)})
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}

                    <div style={infoStyle}>
                        Resolution: {mapData.info.resolution.toFixed(3)}m/cell |
                        Size: {mapData.info.width}×{mapData.info.height}
                    </div>
                </>
            ) : (
                <div style={loadingStyle}>
                    Waiting for map data...
                </div>
            )}
        </div>
    );
}

const containerStyle: CSSProperties = {
    backgroundColor: '#1e293b',
    padding: '15px',
    borderRadius: '5px',
    margin: '20px 0',
    border: '1px solid #334155'
};

const headerStyle: CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '10px',
    flexWrap: 'wrap',
    gap: '10px'
};

const controlsStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
};

const buttonStyle: CSSProperties = {
    backgroundColor: '#334155',
    color: 'white',
    border: 'none',
    padding: '5px 12px',
    borderRadius: '3px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: '500'
};

const errorStyle: CSSProperties = {
    padding: '10px',
    backgroundColor: '#7f1d1d',
    borderRadius: '5px',
    marginBottom: '10px',
    fontSize: '12px'
};

const mapContainerStyle: CSSProperties = {
    overflow: 'auto',
    height: '500px',
    border: '1px solid #475569',
    backgroundColor: '#000',
    borderRadius: '3px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
};

const canvasStyle: CSSProperties = {
    display: 'block',
    imageRendering: 'pixelated',
    cursor: 'pointer'
};

const legendStyle: CSSProperties = {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '15px',
    padding: '12px',
    backgroundColor: '#0f172a',
    borderRadius: '5px',
    marginTop: '10px',
    border: '1px solid #334155'
};

const legendItemStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '12px',
    transition: 'opacity 0.2s'
};

const infoStyle: CSSProperties = {
    marginTop: '10px',
    fontSize: '12px',
    color: '#94a3b8'
};

const loadingStyle: CSSProperties = {
    padding: '50px',
    textAlign: 'center',
    color: '#94a3b8',
    backgroundColor: '#0f172a',
    borderRadius: '5px',
    height: '500px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center'
};
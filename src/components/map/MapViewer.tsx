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

interface MapViewerProps {
    mapData: OccupancyGrid | null;
    robotPose?: { x: number; y: number; yaw: number } | null;
    rosbridgeUrl?: string;
}

export function MapViewer({ mapData, robotPose, rosbridgeUrl = 'ws://localhost:9090' }: MapViewerProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(2);
    const [autoFit, setAutoFit] = useState(true);
    const [renderError] = useState<string>('');
    const [updateCount, setUpdateCount] = useState(0);

    // Joystick state
    const [joystickPos, setJoystickPos] = useState({ x: 0, y: 0 });
    const [joystickDragging, setJoystickDragging] = useState(false);
    const [rosbridgeConnected, setRosbridgeConnected] = useState(false);
    const joystickRef = useRef<HTMLDivElement>(null);
    const wsRef = useRef<WebSocket | null>(null);
    const velocityRef = useRef({ linear: 0, angular: 0 });
    const publishIntervalRef = useRef<number | undefined>(undefined);

    const joystickSize = 140;
    const joystickStickRadius = joystickSize / 4;
    const joystickMaxDistance = joystickSize / 2 - joystickStickRadius;
    const maxLinear = 0.25;
    const maxAngular = 0.5;

    const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);

    // State for internal map/odom data from new WS endpoints
    const [internalMapData, setInternalMapData] = useState<OccupancyGrid | null>(null);
    const [internalRobotPose, setInternalRobotPose] = useState<{ x: number; y: number; yaw: number } | null>(null);

    // Determines effective map/robot data (Prop overrides internal? Or Vice Versa? Usually internal if connected)
    const effectiveMapData = internalMapData || mapData;
    const effectiveRobotPose = internalRobotPose || robotPose;

    // Use specific IP for the new backend
    const WS_BASE_URL = 'ws://192.168.133.199:9090';

    // WebSocket for Map Updates (/ws/map)
    useEffect(() => {
        let ws: WebSocket | null = null;
        let reconnectTimeout: any;

        const connect = () => {
            ws = new WebSocket(`${WS_BASE_URL}/ws/map`);

            ws.onopen = () => {
                console.log('✅ Connected to /ws/map');
            };

            ws.onmessage = async (event) => {
                try {
                    const msg = JSON.parse(event.data);
                    // Expected format:
                    // { header: {...}, info: { resolution, width, height, origin: {...} }, data: "base64..." }

                    if (msg.info && msg.data) {
                        // Decode Base64 data to Int8Array
                        const binaryString = atob(msg.data);
                        const len = binaryString.length;
                        const bytes = new Int8Array(len);
                        for (let i = 0; i < len; i++) {
                            bytes[i] = binaryString.charCodeAt(i);
                        }

                        const newMapData: OccupancyGrid = {
                            info: msg.info,
                            data: bytes
                        };
                        setInternalMapData(newMapData);
                    }
                } catch (e) {
                    console.error("Error parsing /ws/map message:", e);
                }
            };

            ws.onclose = () => {
                console.log('🔌 Disconnected from /ws/map, reconnecting...');
                reconnectTimeout = setTimeout(connect, 3000);
            };

            ws.onerror = (e) => {
                console.error("❌ Error on /ws/map:", e);
                ws?.close();
            };
        };

        connect();

        return () => {
            if (ws) ws.close();
            clearTimeout(reconnectTimeout);
        };
    }, []);

    // WebSocket for Odom Updates (/ws/odom)
    useEffect(() => {
        let ws: WebSocket | null = null;
        let reconnectTimeout: any;

        const connect = () => {
            ws = new WebSocket(`${WS_BASE_URL}/ws/odom`);

            ws.onopen = () => {
                console.log('✅ Connected to /ws/odom');
            };

            ws.onmessage = (event) => {
                try {
                    const msg = JSON.parse(event.data);
                    // Expected format: { x: 1, y: 2, yaw: 0, lin_x: 0, ang_z: 0 }
                    if (typeof msg.x === 'number' && typeof msg.y === 'number' && typeof msg.yaw === 'number') {
                        setInternalRobotPose({
                            x: msg.x,
                            y: msg.y,
                            yaw: msg.yaw
                        });
                    }
                } catch (e) {
                    console.error("Error parsing /ws/odom message:", e);
                }
            };

            ws.onclose = () => {
                console.log('🔌 Disconnected from /ws/odom, reconnecting...');
                reconnectTimeout = setTimeout(connect, 3000);
            };
            ws.onerror = (e) => {
                console.error("❌ Error on /ws/odom:", e);
                ws?.close();
            };
        };

        connect();

        return () => {
            if (ws) ws.close();
            clearTimeout(reconnectTimeout);
        };
    }, []);

    // Existing ROSBridge connection for Joystick /cmd_vel (Keeping as is for now)
    useEffect(() => {
        const ws = new WebSocket(rosbridgeUrl);
        wsRef.current = ws;

        ws.onopen = () => {
            console.log('✅ ROSBridge connected');
            setRosbridgeConnected(true);

            // Advertise /cmd_vel
            ws.send(JSON.stringify({
                op: 'advertise',
                topic: '/cmd_vel',
                type: 'geometry_msgs/Twist'
            }));
        };

        ws.onerror = () => {
            console.error('❌ ROSBridge error');
            setRosbridgeConnected(false);
        };

        ws.onclose = () => {
            console.log('🔌 ROSBridge disconnected');
            setRosbridgeConnected(false);
        };

        return () => {
            if (ws.readyState === WebSocket.OPEN) {
                // Close connection
            }
            ws.close();
        };
    }, [rosbridgeUrl]);

    // Publish velocity only when dragging
    useEffect(() => {
        // Clear any existing interval
        if (publishIntervalRef.current) {
            clearInterval(publishIntervalRef.current);
            publishIntervalRef.current = undefined;
        }

        if (joystickDragging && rosbridgeConnected) {
            // Publish at 10Hz while dragging
            publishIntervalRef.current = window.setInterval(() => {
                if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

                const { linear, angular } = velocityRef.current;

                wsRef.current.send(JSON.stringify({
                    op: 'publish',
                    topic: '/cmd_vel',
                    msg: {
                        linear: { x: linear, y: 0.0, z: 0.0 },
                        angular: { x: 0.0, y: 0.0, z: angular }
                    }
                }));
            }, 100); // 10Hz
        }

        return () => {
            if (publishIntervalRef.current) {
                clearInterval(publishIntervalRef.current);
            }
        };
    }, [joystickDragging, rosbridgeConnected]);

    // 1. Generate Static Map Image (Only repeats when simplified mapData changes)
    useEffect(() => {
        if (!effectiveMapData) return;

        console.time('MapGen');
        const { width, height } = effectiveMapData.info;
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = width;
        tempCanvas.height = height;
        const ctx = tempCanvas.getContext('2d');
        if (!ctx) return;

        const imageData = ctx.createImageData(width, height);
        // Use Uint32Array for 32-bit write access (ABGR order usually)
        const buf = new Uint32Array(imageData.data.buffer);
        const data = effectiveMapData.data;
        const len = data.length;

        // Pre-calc colors (ABGR meaning: 0xAABBGGRR)
        // Adjust these if endianness is different (usually Little Endian)
        const UNKNOWN = 0xFF646464; // Alpha=255, B=100, G=100, R=100
        const FREE = 0xFFFFFFFF;    // Alpha=255, B=255, G=255, R=255

        // This loop is approx 4x faster than byte-by-byte
        for (let i = 0; i < len; i++) {
            const val = data[i];
            if (val === 0) {
                buf[i] = FREE;
            } else if (val < 0) {
                buf[i] = UNKNOWN;
            } else {
                const intensity = Math.floor(255 - (val * 2.55));
                // 0xFF000000 | (intensity << 16) | (intensity << 8) | intensity
                buf[i] = 0xFF000000 | (intensity << 16) | (intensity << 8) | intensity;
            }
        }

        ctx.putImageData(imageData, 0, 0);

        // Store the generated map image
        mapCanvasRef.current = tempCanvas;
        setUpdateCount(c => c + 1); // Trigger render
        console.timeEnd('MapGen');
        console.log(`🗺️ Map updated: ${width}x${height}`);
    }, [effectiveMapData]);

    // 2. Main Render Loop: Composes Map + Robot (Updates on Pose, Zoom, or Map change)
    useEffect(() => {
        if (!effectiveMapData || !canvasRef.current || !containerRef.current || !mapCanvasRef.current) return;

        const canvas = canvasRef.current;
        const container = containerRef.current;
        const ctx = canvas.getContext('2d', { alpha: false }); // Optimize for no transparency
        if (!ctx) return;

        const { width, height, resolution, origin } = effectiveMapData.info;

        let renderScale = scale;
        if (autoFit) {
            const containerWidth = container.clientWidth;
            const containerHeight = container.clientHeight;
            const scaleX = containerWidth / width;
            const scaleY = containerHeight / height;
            renderScale = Math.min(scaleX, scaleY) * 0.95;
        }

        const targetWidth = Math.floor(width * renderScale);
        const targetHeight = Math.floor(height * renderScale);

        // Resize if needed
        if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
            canvas.width = targetWidth;
            canvas.height = targetHeight;
        }

        const render = () => {
            // 1. Draw cached map (Background)
            ctx.imageSmoothingEnabled = false;
            ctx.save();
            ctx.scale(renderScale, -renderScale);
            ctx.translate(0, -height);
            ctx.drawImage(mapCanvasRef.current!, 0, 0);
            ctx.restore();

            // 2. Draw robot (Foreground)
            if (effectiveRobotPose) {
                const robotX = (effectiveRobotPose.x - origin.position.x) / resolution * renderScale;
                const robotY = canvas.height - ((effectiveRobotPose.y - origin.position.y) / resolution * renderScale);

                const robotRadius = (0.2 / resolution) * renderScale;
                const directionLength = (0.4 / resolution) * renderScale;

                ctx.fillStyle = '#00ff00';
                ctx.beginPath();
                ctx.arc(robotX, robotY, robotRadius, 0, 2 * Math.PI);
                ctx.fill();

                const endX = robotX + Math.cos(effectiveRobotPose.yaw) * directionLength;
                const endY = robotY - Math.sin(effectiveRobotPose.yaw) * directionLength;

                ctx.strokeStyle = '#00ff00';
                ctx.lineWidth = Math.max(2, robotRadius / 3);
                ctx.beginPath();
                ctx.moveTo(robotX, robotY);
                ctx.lineTo(endX, endY);
                ctx.stroke();
            }
        };

        const animationFrameId = requestAnimationFrame(render);

        return () => {
            cancelAnimationFrame(animationFrameId);
        };

    }, [effectiveMapData, effectiveRobotPose, scale, autoFit, updateCount]);

    // Joystick handlers
    const updateJoystick = (clientX: number, clientY: number) => {
        if (!joystickRef.current) return;

        const rect = joystickRef.current.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        let dx = clientX - centerX;
        let dy = clientY - centerY;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance > joystickMaxDistance) {
            const angle = Math.atan2(dy, dx);
            dx = Math.cos(angle) * joystickMaxDistance;
            dy = Math.sin(angle) * joystickMaxDistance;
        }

        setJoystickPos({ x: dx, y: dy });

        const normalizedX = dx / joystickMaxDistance;
        const normalizedY = -(dy / joystickMaxDistance);

        // Always set complete velocity object
        velocityRef.current = {
            linear: normalizedY * maxLinear,
            angular: -normalizedX * maxAngular
        };
    };

    const handleJoystickDown = (e: React.PointerEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        setJoystickDragging(true);
        updateJoystick(e.clientX, e.clientY);
    };

    const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (joystickDragging) {
            e.preventDefault();
            e.stopPropagation();
            updateJoystick(e.clientX, e.clientY);
        }
    };

    const handleJoystickUp = (e: React.PointerEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();

        setJoystickDragging(false);

        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }

        // Reset position
        setJoystickPos({ x: 0, y: 0 });

        // Reset velocity
        velocityRef.current = { linear: 0.0, angular: 0.0 };

        // Send explicit stop command
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({
                op: 'publish',
                topic: '/cmd_vel',
                msg: {
                    linear: { x: 0.0, y: 0.0, z: 0.0 },
                    angular: { x: 0.0, y: 0.0, z: 0.0 }
                }
            }));
            console.log('⏹️ Stop command sent');
        }
    };

    return (
        <div style={containerStyle}>
            <div style={headerStyle}>
                <div>
                    <h3 style={{ margin: 0 }}>🗺️ Map Visualization</h3>
                    {updateCount > 0 && (
                        <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                            Updates: {updateCount}
                        </div>
                    )}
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

            {effectiveMapData ? (
                <>
                    <div ref={containerRef} style={mapContainerStyle}>
                        <canvas ref={canvasRef} style={canvasStyle} />
                    </div>

                    <div style={infoStyle}>
                        Resolution: {effectiveMapData.info.resolution.toFixed(3)}m/cell |
                        Size: {effectiveMapData.info.width}×{effectiveMapData.info.height}
                    </div>

                    {/* Joystick at bottom of panel */}
                    <div style={joystickSectionStyle}>
                        <div style={joystickContainerStyle}>
                            <div style={{
                                ...joystickStatusStyle,
                                backgroundColor: rosbridgeConnected ? '#064e3b' : '#7f1d1d'
                            }}>
                                {rosbridgeConnected ? '🎮' : '❌'}
                            </div>

                            <div
                                ref={joystickRef}
                                onPointerDown={handleJoystickDown}
                                onPointerMove={handleJoystickMove}
                                onPointerUp={handleJoystickUp}
                                onPointerCancel={handleJoystickUp}
                                onPointerLeave={handleJoystickUp}
                                style={{
                                    ...joystickBaseStyle,
                                    width: joystickSize,
                                    height: joystickSize,
                                    cursor: joystickDragging ? 'grabbing' : 'grab',
                                    backgroundColor: joystickDragging ? 'rgba(59, 130, 246, 0.25)' : 'rgba(59, 130, 246, 0.15)'
                                }}
                            >
                                <div style={centerDotStyle} />
                                <div
                                    style={{
                                        ...stickStyle,
                                        width: joystickStickRadius * 2,
                                        height: joystickStickRadius * 2,
                                        backgroundColor: joystickDragging ? 'rgba(34, 197, 94, 0.95)' : 'rgba(59, 130, 246, 0.9)',
                                        transform: `translate(${joystickPos.x}px, ${joystickPos.y}px)`,
                                        transition: joystickPos.x === 0 && joystickPos.y === 0 ? 'all 0.15s ease-out' : 'none'
                                    }}
                                />
                            </div>

                            <div style={joystickInfoStyle}>
                                L: {velocityRef.current.linear.toFixed(2)} | A: {velocityRef.current.angular.toFixed(2)}
                            </div>
                        </div>
                    </div>
                </>
            ) : (
                <div style={loadingStyle}>
                    Waiting for SLAM to start mapping...
                    <div style={{ fontSize: '11px', marginTop: '10px' }}>
                        Move the robot to start building the map!
                    </div>
                </div>
            )}
        </div>
    );
}

// All the styles remain the same...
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
    imageRendering: 'pixelated'
};

const joystickSectionStyle: CSSProperties = {
    marginTop: '15px',
    display: 'flex',
    justifyContent: 'center'
};

const joystickContainerStyle: CSSProperties = {
    backgroundColor: 'rgba(30, 41, 59, 0.95)',
    padding: '15px',
    borderRadius: '12px',
    border: '2px solid rgba(59, 130, 246, 0.3)',
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5)',
    backdropFilter: 'blur(10px)',
    display: 'inline-block'
};

const joystickStatusStyle: CSSProperties = {
    fontSize: '18px',
    textAlign: 'center',
    marginBottom: '8px',
    padding: '4px',
    borderRadius: '4px',
    fontWeight: 'bold'
};

const joystickBaseStyle: CSSProperties = {
    borderRadius: '50%',
    position: 'relative',
    touchAction: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto',
    border: '3px solid rgba(59, 130, 246, 0.4)',
    boxShadow: 'inset 0 0 20px rgba(0, 0, 0, 0.5)',
    userSelect: 'none',
    transition: 'background-color 0.2s'
};

const centerDotStyle: CSSProperties = {
    position: 'absolute',
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    pointerEvents: 'none'
};

const stickStyle: CSSProperties = {
    borderRadius: '50%',
    position: 'absolute',
    pointerEvents: 'none',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5)',
    border: '2px solid rgba(255, 255, 255, 0.3)'
};

const joystickInfoStyle: CSSProperties = {
    marginTop: '10px',
    fontSize: '11px',
    color: '#94a3b8',
    textAlign: 'center',
    fontFamily: 'monospace'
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
import { useRef, useEffect, useState, type CSSProperties } from 'react';

interface JoystickProps {
    rosbridgeUrl?: string;
    topic?: string;
    frameId?: string;
}

export function Joystick({
    rosbridgeUrl = 'ws://localhost:9090',
    topic = '/robot1/cmd_vel',
    frameId = 'base_link'
}: JoystickProps) {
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

    // Helper function to create TwistStamped message
    const createTwistStampedMsg = (linear: number, angular: number) => {
        const now = Date.now() / 1000; // Convert to seconds
        const sec = Math.floor(now);
        const nanosec = Math.floor((now - sec) * 1e9);

        return {
            header: {
                stamp: { sec, nanosec },
                frame_id: frameId
            },
            twist: {
                linear: { x: linear, y: 0.0, z: 0.0 },
                angular: { x: 0.0, y: 0.0, z: angular }
            }
        };
    };

    useEffect(() => {
        const ws = new WebSocket(rosbridgeUrl);
        wsRef.current = ws;

        ws.onopen = () => {
            console.log('✅ ROSBridge connected (Joystick)');
            setRosbridgeConnected(true);

            // Advertise /cmd_vel with TwistStamped
            ws.send(JSON.stringify({
                op: 'advertise',
                topic: topic,
                type: 'geometry_msgs/TwistStamped'
            }));
        };

        ws.onerror = () => {
            console.error('❌ ROSBridge error (Joystick)');
            setRosbridgeConnected(false);
        };

        ws.onclose = () => {
            console.log('🔌 ROSBridge disconnected (Joystick)');
            setRosbridgeConnected(false);
        };

        return () => {
            if (ws.readyState === WebSocket.OPEN) {
                // Stop command
                ws.send(JSON.stringify({
                    op: 'publish',
                    topic: topic,
                    msg: createTwistStampedMsg(0.0, 0.0)
                }));
            }
            ws.close();
        };
    }, [rosbridgeUrl, topic]);

    // Publish velocity only when dragging
    useEffect(() => {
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
                    topic: topic,
                    msg: createTwistStampedMsg(linear, angular)
                }));
            }, 100); // 10Hz
        }

        return () => {
            if (publishIntervalRef.current) {
                clearInterval(publishIntervalRef.current);
            }
        };
    }, [joystickDragging, rosbridgeConnected, topic]);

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
                topic: topic,
                msg: createTwistStampedMsg(0.0, 0.0)
            }));
        }
    };

    return (
        <div style={containerStyle}>
            <div style={headerStyle}>
                <h3>🎮 Robot Control</h3>
            </div>
            <div style={joystickContainerStyle}>
                <div style={{
                    ...joystickStatusStyle,
                    backgroundColor: rosbridgeConnected ? '#064e3b' : '#7f1d1d'
                }}>
                    {rosbridgeConnected ? 'CONNECTED' : 'DISCONNECTED'}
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
                    <div>Linear: {velocityRef.current.linear.toFixed(2)} m/s</div>
                    <div>Angular: {velocityRef.current.angular.toFixed(2)} rad/s</div>
                </div>
            </div>
        </div>
    );
}

const containerStyle: CSSProperties = {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden'
};

const headerStyle: CSSProperties = {
    marginBottom: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between'
};

const joystickContainerStyle: CSSProperties = {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(30, 41, 59, 0.5)',
    borderRadius: '8px',
    padding: '10px'
};

const joystickStatusStyle: CSSProperties = {
    fontSize: '10px',
    textAlign: 'center',
    marginBottom: '15px',
    padding: '2px 6px',
    borderRadius: '4px',
    fontWeight: 'bold',
    color: 'white'
};

const joystickBaseStyle: CSSProperties = {
    borderRadius: '50%',
    position: 'relative',
    touchAction: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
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
    marginTop: '15px',
    fontSize: '12px',
    color: '#94a3b8',
    textAlign: 'center',
    fontFamily: 'monospace',
    lineHeight: '1.5'
};
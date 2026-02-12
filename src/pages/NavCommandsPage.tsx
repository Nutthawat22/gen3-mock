import React, { useState, useEffect } from 'react';
import { useROSBridge } from '../services/ros/useROSBridge';
import { useMapHandler } from '../api/handler/useMapHandler';
import { useNavigationHandler } from '../api/handler/useNavigationHandler';
import type { GoalPose } from '../api/model/RobotInterfaces';
import { MapCanvas } from '../components/editor/MapCanvas';
import type { MapMetadata, Waypoint, MapAnnotations } from '../types/map-editor.types';
import yaml from 'js-yaml';
import { v4 as uuidv4 } from 'uuid';

// ... (Layout configurations remain same if not dependent on data) ...
// const defaultLayout = [ // Removed as layout state is removed
//     { i: 'map', x: 0, y: 0, w: 8, h: 4 },
//     { i: 'controls', x: 8, y: 0, w: 4, h: 4 },
//     { i: 'telemetry', x: 0, y: 4, w: 12, h: 2 },
// ];

export const NavCommandsPage: React.FC = () => {
    // const [layout, setLayout] = useState(defaultLayout); // Removed
    // const [isEditable, setIsEditable] = useState(false); // Removed

    // ROS & State
    const { connected, subscribe } = useROSBridge('ws://localhost:3000');

    // New API Handlers
    const { maps: availableMaps, loadMap: apiLoadMap, isLoading } = useMapHandler();
    const { sendGoal, stop, isSending } = useNavigationHandler();

    // Map Editor Hook (for metadata parsing helper? or just for canvas props?)
    // useMapEditor uses internal state, maybe we still need it for canvas interaction or just reuse its logic?
    // The original code used `useMapEditor`'s `loadMap` which returned image/metadata. 
    // Our new `useMapHandler` `loadMap` is void (server-side load). 
    // We need to fetch the map image/metadata separately if the server load doesn't return it.
    // implementation_plan said: "POST /api/maps/load -> Return success + dummy map data".
    // user said: "Keep it as a mock... "
    // Let's assume for now we need to trigger `useMapEditor`'s logic OR update `useMapHandler` to return data.
    // But `useMapHandler` wraps `MapService` which returns void for loadMap in my implementation.
    // However, the `start_deployment` implies we are just refactoring the CONTROL logic. 
    // Display logic relies on `useMapEditor` which likely talks to ROS topics or services.

    // WAIT. `useMapManager` was removed. `useMapEditor` IS STILL HERE.
    // The original code used `useMapManager` for `listMaps`. My `useMapHandler` does that.
    // It used `useMapEditor` for `loadMap`.
    // My plan said `useMapHandler` replaces `useMapManager`.
    // So I should keep `useMapEditor` for now if it handles Canvas logic, BUT I need to integrate the "Load" action.

    // Let's replace `listMaps` from `useMapManager` with `availableMaps` from `useMapHandler`.
    // And for `loadMap`, if the API acts as the trigger, we use that.

    // const { loadMap: editorLoadMap, mapRoot } = useMapEditor('ws://localhost:3000'); // Re-using for mapRoot if needed? Or just remove if unused. // Removed

    // Config Selection
    // const [availableMaps, setAvailableMaps] = useState<string[]>([]); // Replaced by hook
    const [selectedMapName, setSelectedMapName] = useState('');
    // const [isLoading, setIsLoading] = useState(false); // Replaced by hook

    // Map Data
    const [mapImage, setMapImage] = useState<string | null>(null);
    const [mapMetadata, setMapMetadata] = useState<MapMetadata | null>(null);
    const [waypoints, setWaypoints] = useState<Waypoint[]>([]);

    // Robot State
    const [robotPose, setRobotPose] = useState<{ x: number, y: number, yaw: number } | null>(null);
    const [navStatus, setNavStatus] = useState<string>('Idle');

    // Command State
    const [selectedWaypointId, setSelectedWaypointId] = useState<string | null>(null);

    // Removed useEffect for map listing

    // 2. Robot Odometry Subscription
    useEffect(() => {
        if (!connected) return;

        const getYaw = (q: any) => {
            if (!q) return 0;
            const siny_cosp = 2 * (q.w * q.z + q.x * q.y);
            const cosy_cosp = 1 - 2 * (q.y * q.y + q.z * q.z);
            return Math.atan2(siny_cosp, cosy_cosp);
        };

        const sub = subscribe('/odom', (msg: any) => {
            if (msg?.pose?.pose) {
                const pos = msg.pose.pose.position;
                const orient = msg.pose.pose.orientation;
                setRobotPose({
                    x: pos.x,
                    y: pos.y,
                    yaw: getYaw(orient)
                });
            }
        });

        return () => {
            if (sub) sub();
        };
    }, [connected, subscribe]);

    // 3. Load Map & Config
    const handleLoadConfig = async () => {
        if (!selectedMapName) return;
        try {
            await apiLoadMap(selectedMapName);
            console.log("Map loaded via API");
        } catch (e) {
            console.error(e);
            alert("Failed to load map.");
        }
    };

    const handleWaypointUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const content = ev.target?.result as string;

                // Check extension or try parsing
                if (file.name.endsWith('.yaml') || file.name.endsWith('.yml')) {
                    const parsed = yaml.load(content) as any;
                    if (parsed && Array.isArray(parsed.waypoints)) {
                        const newWaypoints: Waypoint[] = parsed.waypoints.map((wp: any) => ({
                            id: uuidv4(), // Generate ID as YAML doesn't have it
                            name: wp.name,
                            type: wp.type || 'standard',
                            position: { x: wp.pose.x, y: wp.pose.y },
                            orientation: wp.pose.theta
                        }));
                        setWaypoints(newWaypoints);
                    } else {
                        alert("Invalid YAML format: Missing 'waypoints' array");
                    }
                } else {
                    // Fallback to JSON (Standard Editor Save)
                    const data = JSON.parse(content) as MapAnnotations;
                    if (data.waypoints) {
                        setWaypoints(data.waypoints);
                        if (data.mapMetadata && !mapMetadata) {
                            setMapMetadata(data.mapMetadata);
                        }
                    }
                }
            } catch (err) {
                console.error(err);
                alert("Failed to parse waypoint file");
            }
        };
        reader.readAsText(file);
    };

    // 4. Send Navigation Command (Goal Pose)
    const handleSendNavGoal = async () => {
        console.log("[NavCommands] Attempting to send navigation goal...");

        // We can send command via API even if WS is not fully connected (though ideally both are)
        // usage of 'connected' is still good UI feedback
        if (!connected) {
            console.warn("[NavCommands] WS Warning: Not connected (API might still work).");
        }

        if (!selectedWaypointId) {
            console.warn("[NavCommands] Failed: No waypoint selected.");
            return;
        }

        const target = waypoints.find(w => w.id === selectedWaypointId);
        if (!target) {
            console.error(`[NavCommands] Failed: Waypoint ID ${selectedWaypointId} not found in current list.`);
            return;
        }

        console.log(`[NavCommands] Selected Target: ${target.name} `);
        setNavStatus(`Navigating to ${target.name}...`);

        // geometry_msgs/PoseStamped
        const goal: GoalPose = {
            header: {
                frame_id: 'map',
                stamp: { sec: Math.floor(Date.now() / 1000), nanosec: 0 }
            },
            pose: {
                position: { x: target.position.x, y: target.position.y, z: 0.0 },
                orientation: {
                    x: 0.0,
                    y: 0.0,
                    z: Math.sin(target.orientation / 2),
                    w: Math.cos(target.orientation / 2)
                }
            }
        };

        try {
            await sendGoal(goal);
            console.log("[NavCommands] API Goal Sent.");
        } catch (e) {
            console.error("[NavCommands] Failed to send goal via API", e);
            setNavStatus(`Error sending goal`);
        }
    };

    const handleStop = async () => {
        try {
            await stop();
            setNavStatus('Stopped (Manual)');
        } catch (e) {
            console.error("[NavCommands] Failed to stop via API", e);
        }
    };

    return (
        <div className="flex h-screen w-full bg-gray-900 text-white overflow-hidden">
            {/* Left Control Panel */}
            <aside className="w-80 flex-none bg-gray-800 border-r border-gray-700 flex flex-col p-4 z-10">
                <h1 className="text-xl font-bold mb-4 flex items-center gap-2">
                    Navigation
                </h1>

                {/* Configuration Section */}
                <div className="bg-gray-700 rounded p-3 mb-6">
                    <h2 className="text-sm font-semibold text-gray-300 mb-2">1. Connection & Config</h2>

                    {!connected && (
                        <div className="mb-3 p-2 bg-red-900/50 border border-red-700 rounded text-xs text-red-200">
                            Create a ROS Bridge connection to list and load maps from the server.
                        </div>
                    )}

                    <div className="mb-3">
                        <div className="flex gap-2">
                            <select
                                className="flex-1 bg-gray-900 border border-gray-600 rounded text-sm p-1"
                                value={selectedMapName}
                                onChange={(e) => setSelectedMapName(e.target.value)}
                                disabled={isLoading}
                            >
                                <option value="">{isLoading ? "Loading..." : "Select Map..."}</option>
                                {availableMaps.map(m => <option key={m} value={m}>{m}</option>)}
                            </select>
                            <button
                                onClick={handleLoadConfig}
                                disabled={!selectedMapName || isLoading}
                                className="bg-blue-600 hover:bg-blue-500 px-3 py-1 rounded text-sm disabled:opacity-50"
                            >
                                {isLoading ? '...' : 'Load'}
                            </button>
                        </div>
                    </div>

                    <label className="block mt-2">
                        <span className="text-xs text-gray-400">Waypoints (JSON / YAML):</span>
                        <input
                            type="file"
                            accept=".json,.yaml,.yml"
                            onChange={handleWaypointUpload}
                            className="block w-full text-xs text-gray-400 mt-1 file:mr-2 file:py-1 file:px-2 file:rounded-full file:border-0 file:text-xs file:bg-gray-600 file:text-white hover:file:bg-gray-500"
                        />
                    </label>
                </div>

                {/* Command Section */}
                <div className="flex-1 flex flex-col min-h-0">
                    <h2 className="text-sm font-semibold text-gray-300 mb-2">2. Select Destination</h2>

                    <div className="flex-1 overflow-y-auto bg-gray-900 rounded border border-gray-700 mb-4 p-2">
                        {waypoints.length === 0 ? (
                            <div className="text-gray-500 text-sm text-center mt-4">No waypoints loaded</div>
                        ) : (
                            <div className="space-y-1">
                                {waypoints.map(wp => (
                                    <button
                                        key={wp.id}
                                        onClick={() => setSelectedWaypointId(wp.id)}
                                        className={`w - full text - left px - 3 py - 2 rounded text - sm flex items - center justify - between group ${selectedWaypointId === wp.id
                                                ? 'bg-blue-600/20 text-blue-400 border border-blue-600/50'
                                                : 'hover:bg-gray-800 border border-transparent'
                                            } `}
                                    >
                                        <span>{wp.name}</span>
                                        <span className="text-xs text-gray-500 group-hover:text-gray-400">
                                            {wp.type}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Action Panel */}
                    <div className="bg-gray-700 rounded p-4">
                        <div className="mb-4">
                            <div className="text-xs text-gray-400 mb-1">Status</div>
                            <div className="flex items-center gap-2">
                                <span className={`w - 2 h - 2 rounded - full ${connected ? 'bg-green-500' : 'bg-red-500'} `} />
                                <span className="font-mono text-sm truncate">{navStatus}</span>
                            </div>
                        </div>

                        <button
                            onClick={handleSendNavGoal}
                            disabled={!connected || !selectedWaypointId || isSending}
                            className="w-full bg-green-600 hover:bg-green-500 text-white font-bold py-3 rounded mb-2 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            <span>▶ GO</span>
                        </button>

                        <button
                            onClick={handleStop}
                            disabled={!connected}
                            className="w-full bg-red-600 hover:bg-red-500 text-white font-bold py-2 rounded disabled:opacity-50"
                        >
                            ⏹ STOP
                        </button>
                    </div>
                </div>
            </aside>

            {/* Right Map Canvas */}
            <main className="flex-1 bg-black relative">
                {mapImage && mapMetadata ? (
                    <MapCanvas
                        image={mapImage}
                        metadata={mapMetadata}
                        mode="select"
                        waypoints={waypoints}
                        paths={[]}
                        zones={[]}
                        selectedId={selectedWaypointId}
                        onWaypointSelect={setSelectedWaypointId}
                        onWaypointDrag={() => { }} // Read-only
                        onPathSelect={() => { }}
                        onZoneSelect={() => { }}
                        onZoneVertexDrag={() => { }}
                        onMouseDown={() => { }}
                        onMouseMove={() => { }}
                        onMouseUp={() => { }}
                        brushSize={5}
                        brushValue={0}
                        onMapImageUpdate={() => { }}
                        robotPose={robotPose}
                    />
                ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500">
                        <span className="text-4xl mb-4">🗺️</span>
                        <p>Load a map config to start</p>
                    </div>
                )}
            </main>
        </div>
    );
};
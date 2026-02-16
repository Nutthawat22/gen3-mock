import React, { useState, useEffect } from 'react';
import { useROSBridge } from '../services/ros/useROSBridge';
import { useMapManager } from '../hooks/useMapManager';
import { MapCanvas } from '../components/editor/MapCanvas';
import type { MapMetadata, Waypoint, MapAnnotations } from '../types/map-editor.types';
import yaml from 'js-yaml';
import { v4 as uuidv4 } from 'uuid';
import { parsePGM, occupancyGridToDataURL } from '../utils/mapParsers';
// import { api } from '../services/api'; // Removed API usage for map loading
import type { GoalPose } from '@/api/model/RobotInterfaces';

export const NavCommandsPage: React.FC = () => {
    // ROS & State
    const { connected, subscribe, publish } = useROSBridge('ws://localhost:9090'); // Changed to 9090 as likely default
    const { listMaps, loadStaticMap, loading: mapLoading, connected: mapManagerConnected } = useMapManager({ rosbridgeUrl: 'ws://localhost:9090' });

    // Config Selection
    const [availableMaps, setAvailableMaps] = useState<string[]>([]);
    const [selectedMapName, setSelectedMapName] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    // Map Data
    const [mapImage, setMapImage] = useState<string | null>(null);
    const [mapMetadata, setMapMetadata] = useState<MapMetadata | null>(null);
    const [waypoints, setWaypoints] = useState<Waypoint[]>([]);

    // Robot State
    const [robotPose, setRobotPose] = useState<{ x: number, y: number, yaw: number } | null>(null);
    const [navStatus, setNavStatus] = useState<string>('Idle');

    // Command State
    const [selectedWaypointId, setSelectedWaypointId] = useState<string | null>(null);
    const [isUploading, setIsUploading] = useState(false);

    // 1. Fetch Map List when manager connects
    useEffect(() => {
        if (mapManagerConnected) {
            listMaps().then(setAvailableMaps);
        }
    }, [mapManagerConnected, listMaps]);

    // 2. Robot Odometry & Map Subscription
    useEffect(() => {
        if (!connected) return;

        const getYaw = (q: any) => {
            if (!q) return 0;
            const siny_cosp = 2 * (q.w * q.z + q.x * q.y);
            const cosy_cosp = 1 - 2 * (q.y * q.y + q.z * q.z);
            return Math.atan2(siny_cosp, cosy_cosp);
        };

        const subOdom = subscribe('/odom', (msg: any) => {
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

        // Subscribe to /map directly from ROS
        const subMap = subscribe('/map', (msg: any) => {
            console.log("Received map update from ROS");
            const result = occupancyGridToDataURL(msg);
            if (result) {
                setMapImage(result.dataUrl);
                setMapMetadata({
                    image: result.dataUrl,
                    resolution: msg.info.resolution,
                    origin: [
                        msg.info.origin.position.x,
                        msg.info.origin.position.y,
                        0 // Yaw is usually ignored for origin in 2D map metadata for this viewer
                    ],
                    width: result.width,
                    height: result.height,
                    occupied_thresh: 0.65, // Standard defaults
                    free_thresh: 0.196,
                    negate: 0
                });
            }
        });

        return () => {
            if (subOdom) subOdom();
            if (subMap) subMap();
        };
    }, [connected, subscribe]);

    // 3. Load Map & Config (Using Map Manager - Direct ROS Service)
    const handleLoadConfig = async () => {
        if (!selectedMapName) return;
        setIsLoading(true);
        try {
            // 1. Tell ROS to load the static map (this triggers /map update)
            await loadStaticMap(selectedMapName);

            // We no longer fetch from API. We rely on the /map subscription above.
            // Note: Waypoints are not loaded because they were in a JSON file on server.
            // If we need waypoints, we might need to load them via a different mechanism
            // or accept they are empty for now.
            setWaypoints([]);

        } catch (e) {
            console.error(e);
            alert("Failed to load map.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;

        let yamlFile: File | null = null;
        let pgmFile: File | null = null;
        let jsonFile: File | null = null;

        // Categorize files
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (file.name.endsWith('.yaml') || file.name.endsWith('.yml')) {
                yamlFile = file;
            } else if (file.name.endsWith('.pgm')) {
                pgmFile = file;
            } else if (file.name.endsWith('.json')) {
                jsonFile = file;
            }
        }

        // 1. Handle JSON (Waypoints/Metadata from Editor)
        if (jsonFile) {
            const text = await jsonFile.text();
            try {
                const data = JSON.parse(text) as MapAnnotations;
                if (data.waypoints) {
                    setWaypoints(data.waypoints);
                }
                if (data.mapMetadata) {
                    setMapMetadata(data.mapMetadata);
                    // If JSON contains image data (full save), load it
                    if (data.mapMetadata.image) {
                        setMapImage(data.mapMetadata.image);
                    }
                }
            } catch (err) {
                console.error(err);
                alert("Failed to parse JSON file");
            }
        }

        // 2. Handle PGM + YAML (Map Image + Metadata)
        if (yamlFile && pgmFile) {
            try {
                const yamlText = await yamlFile.text();
                const parsed: any = yaml.load(yamlText);
                const pgmBuffer = await pgmFile.arrayBuffer();
                const { width, height, dataUrl } = parsePGM(pgmBuffer);

                const metadata: MapMetadata = {
                    image: dataUrl,
                    resolution: parsed.resolution,
                    origin: parsed.origin,
                    occupied_thresh: parsed.occupied_thresh,
                    free_thresh: parsed.free_thresh,
                    negate: parsed.negate,
                    width: width,
                    height: height
                };

                setMapImage(dataUrl);
                setMapMetadata(metadata);
            } catch (err) {
                console.error("Error loading map:", err);
                alert("Failed to load map files (PGM+YAML).");
            }
        }

        // 3. Handle Standalone YAML (Waypoints only, legacy/simple format)
        if (yamlFile && !pgmFile && !jsonFile) {
            try {
                const content = await yamlFile.text();
                const parsed = yaml.load(content) as any;

                // If it looks like a simple waypoint list
                if (parsed && Array.isArray(parsed.waypoints)) {
                    const newWaypoints: Waypoint[] = parsed.waypoints.map((wp: any) => ({
                        id: uuidv4(),
                        name: wp.name,
                        type: wp.type || 'standard',
                        position: { x: wp.pose.x, y: wp.pose.y },
                        orientation: wp.pose.theta
                    }));
                    setWaypoints(newWaypoints);
                } else {
                    // Might be a map config without PGM, or unified config?
                    // For NavCommands, we primarily want waypoints or map data.
                    // If it's a unified config (from conversation 69b2...):
                    if (parsed.waypoints || parsed.patrol_routes) {
                        // Similar logic to MapEditor's unified loader could go here
                        // For now, let's stick to the existing simple waypoint logic + map loading
                        console.warn("Loaded YAML but it wasn't a map pair or simple waypoint list.");
                    }
                }
            } catch (err) {
                console.error(err);
            }
        }
    };

    // 4. Send Navigation Command (Goal Pose)
    const sendNavGoal = () => {
        console.log("[NavCommands] Attempting to send navigation goal...");

        if (!connected) {
            console.warn("[NavCommands] Failed: Not connected to ROS Bridge.");
            return;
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

        console.log(`[NavCommands] Selected Target: ${target.name}`);
        console.log(`[NavCommands] Position: (x=${target.position.x}, y=${target.position.y}), Theta: ${target.orientation}`);

        setNavStatus(`Navigating to ${target.name}...`);

        // geometry_msgs/PoseStamped
        const goal: GoalPose = {
            pos_x: target.position.x,
            pos_y: target.position.y,
            pos_z: 0.0,
            ori_x: 0.0,
            ori_y: 0.0,
            ori_z: Math.sin(target.orientation / 2),
            ori_w: Math.cos(target.orientation / 2)
        };

        console.log("[NavCommands] Publishing to /goal_pose:", JSON.stringify(goal, null, 2));
        publish('/goal_pose', goal, 'geometry_msgs/PoseStamped');
        console.log("[NavCommands] Publish executed.");
    };

    const handleStop = () => {
        // geometry_msgs/Twist
        const msg = {
            linear: { x: 0.0, y: 0.0, z: 0.0 },
            angular: { x: 0.0, y: 0.0, z: 0.0 }
        };

        publish('/cmd_vel', msg, 'geometry_msgs/Twist');
        setNavStatus('Stopped (Manual)');
    };

    const handleMapPublish = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;

        let yamlFile: File | null = null;
        let pgmFile: File | null = null;

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (file.name.endsWith('.yaml') || file.name.endsWith('.yml')) {
                yamlFile = file;
            } else if (file.name.endsWith('.pgm')) {
                pgmFile = file;
            }
        }

        if (!yamlFile || !pgmFile) {
            alert("Please select both a .yaml and a .pgm file.");
            return;
        }

        if (!connected) {
            alert("Please connect to ROS Bridge first!");
            return;
        }

        setIsUploading(true);

        try {
            // 1. Parse YAML
            const yamlText = await yamlFile.text();
            const parsed: any = yaml.load(yamlText);

            // 2. Parse PGM to raw data
            const pgmBuffer = await pgmFile.arrayBuffer();
            const { width, height, dataUrl } = parsePGM(pgmBuffer);

            // Create an image to draw to canvas to read pixels
            const img = new Image();
            img.src = dataUrl;
            await new Promise((resolve) => { img.onload = resolve; });

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error("Canvas context failed");

            // Flip Y for ROS map convention (if needed based on PGM)
            // Standard PGM is top-left origin. ROS map is bottom-left.
            ctx.scale(1, -1);
            ctx.translate(0, -height);
            ctx.drawImage(img, 0, 0);

            const imgData = ctx.getImageData(0, 0, width, height);
            const pixels = imgData.data; // RGBA

            const gridData = new Int8Array(width * height);

            const occ_thresh = parsed.occupied_thresh || 0.65;
            const free_thresh = parsed.free_thresh || 0.196;
            const negate = parsed.negate || 0;

            for (let i = 0; i < width * height; i++) {
                const r = pixels[i * 4];
                const g = pixels[i * 4 + 1];
                const b = pixels[i * 4 + 2];
                const avg = (r + g + b) / 3.0;
                const normalized = avg / 255.0; // 0.0 (black) to 1.0 (white)

                // Map to ROS Occupancy
                const occ = negate ? normalized : (1.0 - normalized);

                if (occ > occ_thresh) {
                    gridData[i] = 100;
                } else if (occ < free_thresh) {
                    gridData[i] = 0;
                } else {
                    gridData[i] = -1; // Unknown
                }
            }

            const occupancyGrid = {
                header: {
                    frame_id: 'map',
                    stamp: { sec: Math.floor(Date.now() / 1000), nanosec: (Date.now() % 1000) * 1000000 }
                },
                info: {
                    map_load_time: { sec: 0, nanosec: 0 },
                    resolution: parsed.resolution,
                    width: width,
                    height: height,
                    origin: {
                        position: { x: parsed.origin[0], y: parsed.origin[1], z: parsed.origin[2] || 0.0 },
                        orientation: { x: 0, y: 0, z: 0, w: 1 }
                    }
                },
                data: Array.from(gridData)
            };

            console.log(`Publishing OccupancyGrid to /map (${width}x${height})...`);
            publish('/map', occupancyGrid, 'nav2_msgs/OccupancyGrid');
            alert("Map published to /map directly!");

        } catch (err: any) {
            console.error("Publish failed:", err);
            alert(`Error: ${err.message}`);
        } finally {
            setIsUploading(false);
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
                                disabled={!mapManagerConnected}
                            >
                                <option value="">{mapManagerConnected ? "Select Map..." : "Connecting..."}</option>
                                {availableMaps.map(m => <option key={m} value={m}>{m}</option>)}
                            </select>
                            <button
                                onClick={handleLoadConfig}
                                disabled={!selectedMapName || isLoading || mapLoading || !connected}
                                className="bg-blue-600 hover:bg-blue-500 px-3 py-1 rounded text-sm disabled:opacity-50"
                            >
                                {isLoading || mapLoading ? 'Loading...' : 'Load'}
                            </button>
                        </div>
                    </div>

                    <label className="block mt-2">
                        <span className="text-xs text-gray-400">Load File(s) (Local Preview):</span>
                        <input
                            type="file"
                            multiple
                            accept=".json,.yaml,.yml,.pgm"
                            onChange={handleFileUpload}
                            className="block w-full text-xs text-gray-400 mt-1 file:mr-2 file:py-1 file:px-2 file:rounded-full file:border-0 file:text-xs file:bg-gray-600 file:text-white hover:file:bg-gray-500"
                        />
                    </label>

                    <div className="mt-4 pt-4 border-t border-gray-600">
                        <h2 className="text-sm font-semibold text-gray-300 mb-2">3. Direct Publish to Robot (/map)</h2>
                        <label className="block mt-2">
                            <span className="text-xs text-gray-400">Select Map Pair (.pgm + .yaml) to Publish:</span>
                            <input
                                type="file"
                                multiple
                                accept=".yaml,.yml,.pgm"
                                onChange={handleMapPublish}
                                disabled={isUploading}
                                className="block w-full text-xs text-gray-400 mt-1 file:mr-2 file:py-1 file:px-2 file:rounded-full file:border-0 file:text-xs file:bg-blue-700 file:text-white hover:file:bg-blue-600 disabled:opacity-50"
                            />
                        </label>
                        {isUploading && <div className="text-xs text-blue-400 mt-1">Uploading and Syncing...</div>}
                    </div>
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
                                        className={`w-full text-left px-3 py-2 rounded text-sm flex items-center justify-between group ${selectedWaypointId === wp.id
                                            ? 'bg-blue-600/20 text-blue-400 border border-blue-600/50'
                                            : 'hover:bg-gray-800 border border-transparent'
                                            }`}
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
                            onClick={sendNavGoal}
                            disabled={!connected || !selectedWaypointId}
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
            < main className="flex-1 bg-black relative" >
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
            </main >
        </div >
    );
};

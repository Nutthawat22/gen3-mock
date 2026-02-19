import React, { useState, useEffect } from 'react';
import { MapCanvas } from '../components/editor/MapCanvas';
import type { MapMetadata, Waypoint } from '../types/map-editor.types';
import { occupancyGridToDataURL } from '../utils/mapParsers';
import { MapService } from '../api/service/MapService';
import { webSocketService } from '../api/service/WebSocketService';
import { useMapEditor } from '../hooks/useMapEditor';
import type { GoalPose } from '@/api/model/RobotInterfaces';
import { NavigationService } from '../api/service/NavigationService';


export const NavCommandsPage: React.FC = () => {
    const [waypoints, setWaypoints] = useState<Waypoint[]>([]);

    const [availableMaps, setAvailableMaps] = useState<string[]>([]);
    const [selectedMapName, setSelectedMapName] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const [mapImage, setMapImage] = useState<string | null>(null);
    const [mapMetadata, setMapMetadata] = useState<MapMetadata | null>(null);

    const [robotPose, setRobotPose] = useState<{ x: number, y: number, yaw: number } | null>(null);
    const [navStatus, setNavStatus] = useState<string>('Idle');

    const [selectedWaypointId, setSelectedWaypointId] = useState<string | null>(null);
    const fetchMapList = async () => {
        try {
            const maps = await MapService.getMapList();
            setAvailableMaps(maps);
            if (maps.length > 0 && !selectedMapName) {
                setSelectedMapName(maps[0]);
            }
        } catch (e) {
            console.error("Failed to list maps via MapService:", e);
            alert("Failed to fetch map list from server.");
        }
    };

    useEffect(() => {
        const unsubOdom = webSocketService.subscribeOdom((data: { x: number; y: number; yaw: number }) => {
            setRobotPose({
                x: data.x,
                y: data.y,
                yaw: data.yaw
            });
        });

        const unsubMap = webSocketService.subscribeMap((data: any) => {
            console.log("Received map update from WebSocketService");
            const result = occupancyGridToDataURL(data);
            if (result) {
                setMapImage(result.dataUrl);
                setMapMetadata({
                    image: result.dataUrl,
                    resolution: data.info.resolution,
                    origin: [
                        data.info.origin.position.x,
                        data.info.origin.position.y,
                        0
                    ],
                    width: result.width,
                    height: result.height,
                    occupied_thresh: 0.65,
                    free_thresh: 0.196,
                    negate: 0
                });
            }
        });

        return () => {
            unsubOdom();
            unsubMap();
        };
    }, []);

    const { loadMap } = useMapEditor();

    const handleLoadConfig = async () => {
        if (!selectedMapName) return;
        setIsLoading(true);
        try {
            await MapService.loadMap(selectedMapName);
            const result = await loadMap(selectedMapName);

            if (result) {
                setMapImage(result.dataUrl);
                setMapMetadata(result.metadata);

                if (result.annotations && Array.isArray(result.annotations.waypoints)) {
                    setWaypoints(result.annotations.waypoints);
                    console.log(`[NavCommands] Loaded ${result.annotations.waypoints.length} waypoints.`);
                } else {
                    setWaypoints([]);
                }
            }

        } catch (e: any) {
            console.error(e);
            alert(`Failed to load map: ${e.message}`);
        } finally {
            setIsLoading(false);
        }
    };

    const sendNavGoal = async () => {
        console.log("[NavCommands] Attempting to send navigation goal...");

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
        const goal: GoalPose = {
            pos_x: target.position.x,
            pos_y: target.position.y,
            pos_z: 0.0,
            ori_x: 0.0,
            ori_y: 0.0,
            ori_z: Math.sin(target.orientation / 2),
            ori_w: Math.cos(target.orientation / 2)
        };

        try {
            console.log("[NavCommands] Sending goal via NavigationService:", JSON.stringify(goal, null, 2));
            await NavigationService.sendGoal(goal);
            console.log("[NavCommands] Goal sent successfully.");
        } catch (e: any) {
            console.error("[NavCommands] Failed to send goal:", e);
            const errorMsg = e.message || String(e);
            setNavStatus(`Failed: ${errorMsg}`);
            alert(`Failed to send navigation goal:\n\n${errorMsg}\n\nCheck browser console for details.`);
        }
    };

    const handleStop = async () => {
        setNavStatus('Stopping...');
        try {
            await NavigationService.stop();
            setNavStatus('Stopped (Manual)');
        } catch (e: any) {
            console.error("[NavCommands] Failed to stop:", e);
            setNavStatus(`Stop Failed: ${e.message}`);
        }
    };



    return (
        <div className="flex h-screen w-full bg-gray-900 text-white overflow-hidden">
            <aside className="w-80 flex-none bg-gray-800 border-r border-gray-700 flex flex-col p-4 z-10">
                <h1 className="text-xl font-bold mb-4 flex items-center gap-2">
                    Navigation
                </h1>

                <div className="bg-gray-700 rounded p-3 mb-6">
                    <h2 className="text-sm font-semibold text-gray-300 mb-2">1. Connection & Config</h2>
                    <div className="mb-3">
                        <div className="flex gap-2 mb-2">
                            <button
                                onClick={fetchMapList}
                                className="w-full bg-cyan-700 hover:bg-cyan-600 px-2 py-1 rounded text-white text-xs flex items-center justify-center gap-1"
                                title="Scan Server Maps (API)"
                            >
                                🔄 Get Map List
                            </button>
                        </div>

                        <div className="flex gap-2">
                            <select
                                className="flex-1 bg-gray-900 border border-gray-600 rounded text-sm p-1"
                                value={selectedMapName}
                                onChange={(e) => setSelectedMapName(e.target.value)}
                                disabled={availableMaps.length === 0}
                            >
                                <option value="" disabled>Select Map...</option>
                                {availableMaps.map(m => <option key={m} value={m}>{m}</option>)}
                            </select>
                            <button
                                onClick={handleLoadConfig}
                                disabled={!selectedMapName || isLoading}
                                className="bg-blue-600 hover:bg-blue-500 px-3 py-1 rounded text-sm disabled:opacity-50"
                            >
                                {isLoading ? 'Loading...' : 'Load'}
                            </button>
                        </div>
                    </div>


                </div>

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

                    <div className="bg-gray-700 rounded p-4">
                        <div className="mb-4">
                            <div className="text-xs text-gray-400 mb-1">Status</div>
                            <div className="flex items-center gap-2">
                                <span className={`w - 2 h - 2 rounded - full`} />
                                <span className="font-mono text-sm truncate">{navStatus}</span>
                            </div>
                        </div>

                        <button
                            onClick={sendNavGoal}
                            disabled={!selectedWaypointId}
                            className="w-full bg-green-600 hover:bg-green-500 text-white font-bold py-3 rounded mb-2 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            <span>▶ GO</span>
                        </button>

                        <button
                            onClick={handleStop}
                            className="w-full bg-red-600 hover:bg-red-500 text-white font-bold py-2 rounded disabled:opacity-50"
                        >
                            ⏹ STOP
                        </button>
                    </div>
                </div>
            </aside>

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

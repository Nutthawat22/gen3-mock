import React, { useState, useEffect } from 'react';
import { useMapManager } from '../hooks/useMapManager';
import { MapEditor } from './MapEditor';

// Define props for MapCustomPage if needed, or leave empty
interface MapCustomPageProps {
    rosbridgeUrl?: string; // Optional if we want flexible URL
}

const DEFAULT_ROSBRIDGE_URL = 'ws://localhost:9090';

export const MapCustomPage: React.FC<MapCustomPageProps> = ({ rosbridgeUrl = DEFAULT_ROSBRIDGE_URL }) => {
    const { loadMap, loading, lastAction } = useMapManager({ rosbridgeUrl });
    const [mapData, setMapData] = useState<any>(null);
    const [mapName, setMapName] = useState('placeholder');

    // We need to subscribe to /map to get the loaded map
    useEffect(() => {
        const ws = new WebSocket(rosbridgeUrl);
        ws.onopen = () => {
            ws.send(JSON.stringify({
                op: 'subscribe',
                topic: '/static_map',
                type: 'nav_msgs/OccupancyGrid'
            }));
        };
        ws.onmessage = (event) => {
            const msg = JSON.parse(event.data);
            if (msg.topic === '/static_map') {
                // Only update if it's a new message
                setMapData(() => {
                    // Compare timestamps or simpler: just update. 
                    // React state update is cheap enough for map once in a while.
                    return msg.msg;
                });
            }
        };
        return () => ws.close();
    }, [rosbridgeUrl]);

    return (
        <div className="flex h-full w-full bg-black text-white">
            {/* Sidebar / Control Panel */}
            <div className="w-64 bg-gray-900 border-r border-gray-800 p-4 flex flex-col gap-4 shrink-0 overflow-y-auto">
                <h2 className="text-xl font-bold mb-4 border-b border-gray-800 pb-2">Map Editor</h2>

                <div className="bg-gray-800 p-3 rounded shadow-md">
                    <h3 className="font-semibold mb-2 text-sm text-gray-300">Load Map</h3>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={mapName}
                            onChange={(e) => setMapName(e.target.value)}
                            className="w-full bg-gray-700 p-2 rounded text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Map name..."
                        />
                        <button
                            onClick={() => loadMap(mapName)}
                            disabled={loading}
                            className="bg-blue-600 hover:bg-blue-500 p-2 rounded disabled:opacity-50 transition-colors"
                        >
                            Load
                        </button>
                    </div>
                    {lastAction && (
                        <div className="text-xs mt-2 text-gray-400 break-words bg-gray-900 p-2 rounded border border-gray-700 font-mono">
                            {lastAction}
                        </div>
                    )}
                </div>

                <div className="bg-gray-800 p-3 rounded flex-1 shadow-md">
                    <h3 className="font-semibold mb-2 text-sm text-gray-300">Instructions</h3>
                    <ul className="text-xs text-gray-400 list-disc pl-4 space-y-2">
                        <li>Load a map (e.g., 'placeholder' or 'living_room').</li>
                        <li>Use <b>Pan</b> (default) to drag view.</li>
                        <li>Use <b>Brush</b> (Black) to verify obstacles.</li>
                        <li>Use <b>Eraser</b> (White) to clear areas.</li>
                        <li>Adjust <b>Size</b> slider for tool width.</li>
                        <li>Click <b>Save Changes</b> to overwrite or save new file.</li>
                    </ul>
                </div>
            </div>

            {/* Main Editor Area */}
            <div className="flex-1 relative bg-gray-950 overflow-hidden">
                {mapData ? (
                    <MapEditor mapData={mapData} rosbridgeUrl={rosbridgeUrl} />
                ) : (
                    <div className="flex flex-col items-center justify-center h-full text-gray-500 gap-4">
                        <div className="text-6xl text-gray-800">🗺️</div>
                        <p>No map loaded. Please load a map from the sidebar.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

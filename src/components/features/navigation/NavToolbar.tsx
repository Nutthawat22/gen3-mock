import React from 'react';
import { useNavCommandContext } from '../../../contexts/NavCommandContext';

export const NavToolbar: React.FC = () => {
    const {
        availableMaps,
        selectedMapName,
        setSelectedMapName,
        isLoading,
        waypoints,
        selectedWaypointId,
        navStatus,
        fetchMapList,
        handleLoadConfig,
        setSelectedWaypointId,
        sendNavGoal,
        handleStop
    } = useNavCommandContext();

    return (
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
                            <span className={`w-2 h-2 rounded-full ${navStatus === 'Idle' ? 'bg-gray-400' : 'bg-green-500 animate-pulse'}`} />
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
    );
};

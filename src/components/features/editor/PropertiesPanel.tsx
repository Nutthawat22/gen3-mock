import React from 'react';
import type { EditorState, Waypoint, Path } from '../../../types/map-editor.types';

interface PropertiesPanelProps {
    selectedId: string;
    selectedType: 'waypoint' | 'path' | 'zone';
    annotations: EditorState['annotations'];
    onUpdate: (id: string, updates: any) => void;
    onDelete: (id: string) => void;
    showControls?: boolean;
    onToggleControls?: (show: boolean) => void;
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
    selectedId,
    selectedType,
    annotations,
    onUpdate,
    onDelete,
    showControls,
    onToggleControls
}) => {
    const item = selectedType === 'waypoint'
        ? annotations.waypoints.find(w => w.id === selectedId)
        : selectedType === 'path'
            ? annotations.paths.find(p => p.id === selectedId)
            : selectedType === 'zone'
                ? annotations.zones.find(z => z.id === selectedId)
                : null;

    if (!item) return <div className="p-4 text-gray-500">Item not found</div>;

    return (
        <div className="w-full p-4 overflow-y-auto flex flex-col h-full">
            <h3 className="font-bold mb-4 text-white border-b border-gray-700 pb-2">
                {selectedType.charAt(0).toUpperCase() + selectedType.slice(1)} Properties
            </h3>

            <div className="space-y-4 flex-1">
                <div>
                    <label className="text-xs text-gray-400 block mb-1">Name</label>
                    <input
                        type="text"
                        value={item.name}
                        onChange={(e) => onUpdate(item.id, { name: e.target.value })}
                        className="w-full bg-gray-700 border border-gray-600 rounded p-1 text-sm text-white focus:border-blue-500 outline-none"
                    />
                </div>

                {selectedType === 'waypoint' && (
                    <>
                        <div>
                            <label className="text-xs text-gray-400 block mb-1">Type</label>
                            <select
                                value={(item as Waypoint).type}
                                onChange={(e) => onUpdate(item.id, { type: e.target.value })}
                                className="w-full bg-gray-700 border border-gray-600 rounded p-1 text-sm text-white focus:border-blue-500 outline-none"
                            >
                                <option value="standard">Standard</option>
                                <option value="charging">Charging</option>
                                <option value="parking">Parking</option>
                                <option value="pickup">Pickup</option>
                                <option value="dropoff">Dropoff</option>
                            </select>
                        </div>

                        <div>
                            <label className="text-xs text-gray-400 block mb-1">Orientation (deg)</label>
                            <input
                                type="number"
                                value={Math.round(((item as Waypoint).orientation * 180) / Math.PI)}
                                onChange={(e) => {
                                    const deg = parseFloat(e.target.value);
                                    const rad = (deg * Math.PI) / 180;
                                    onUpdate(item.id, { orientation: rad });
                                }}
                                className="w-full bg-gray-700 border border-gray-600 rounded p-1 text-sm text-white focus:border-blue-500 outline-none"
                            />
                        </div>
                    </>
                )}

                {selectedType === 'path' && (
                    <>
                        <div>
                            <label className="text-xs text-gray-400 block mb-1">Type</label>
                            <select
                                value={(item as Path).type}
                                onChange={(e) => onUpdate(item.id, { type: e.target.value })}
                                className="w-full bg-gray-700 border border-gray-600 rounded p-1 text-sm text-white focus:border-blue-500 outline-none"
                            >
                                <option value="patrol">Patrol</option>
                                <option value="delivery">Delivery</option>
                                <option value="custom">Custom</option>
                            </select>
                        </div>

                        <div>
                            <label className="text-xs text-gray-400 block mb-1">Waypoints ({(item as Path).waypoints.length})</label>
                            <div className="bg-gray-700 rounded border border-gray-600 max-h-40 overflow-y-auto">
                                {(item as Path).waypoints.map((wpId, idx) => {
                                    const wp = annotations.waypoints.find(w => w.id === wpId);
                                    return (
                                        <div key={`${wpId}-${idx}`} className="flex items-center justify-between p-2 text-xs border-b border-gray-600 last:border-0 hover:bg-gray-600">
                                            <span className="truncate">{idx + 1}. {wp?.name || 'Unknown'}</span>
                                            <button
                                                onClick={() => {
                                                    const newWaypoints = [...(item as Path).waypoints];
                                                    newWaypoints.splice(idx, 1);
                                                    onUpdate(item.id, { waypoints: newWaypoints });
                                                }}
                                                className="text-red-400 hover:text-red-300"
                                                title="Remove from path"
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    );
                                })}
                                {(item as Path).waypoints.length === 0 && (
                                    <div className="p-2 text-xs text-gray-500 text-center">No waypoints</div>
                                )}
                            </div>
                        </div>

                        <div>
                            <label className="flex items-center gap-2 cursor-pointer bg-gray-700 p-2 rounded border border-gray-600 hover:bg-gray-600">
                                <input
                                    type="checkbox"
                                    checked={showControls || false}
                                    onChange={(e) => onToggleControls && onToggleControls(e.target.checked)}
                                    className="rounded border-gray-500 text-blue-600 focus:ring-blue-500"
                                />
                                <span className="text-sm">Edit Curve</span>
                            </label>
                            <p className="text-[10px] text-gray-400 mt-1 px-1">
                                Enable to see and drag curve handles on the map.
                            </p>
                        </div>
                    </>
                )}

                {/* Generic Metadata Editor could go here */}
            </div>

            <div className="mt-4 pt-4 border-t border-gray-700">
                <button
                    onClick={() => onDelete(item.id)}
                    className="w-full bg-red-900/50 hover:bg-red-900 text-red-200 py-1 rounded text-sm border border-red-800 transition-colors"
                >
                    Delete {selectedType}
                </button>
            </div>
        </div>
    );
};

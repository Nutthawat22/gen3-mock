import React from 'react';
import type { EditorState, Waypoint } from '../../types/map-editor.types';

interface PropertiesPanelProps {
    selectedId: string;
    selectedType: 'waypoint' | 'path' | 'zone';
    annotations: EditorState['annotations'];
    onUpdate: (id: string, updates: any) => void;
    onDelete: (id: string) => void;
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
    selectedId,
    selectedType,
    annotations,
    onUpdate,
    onDelete
}) => {
    const item = selectedType === 'waypoint'
        ? annotations.waypoints.find(w => w.id === selectedId)
        // : selectedType === 'path' ? annotations.paths.find(p => p.id === selectedId)
        // : annotations.zones.find(z => z.id === selectedId);
        : null; // TODO: Implement others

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

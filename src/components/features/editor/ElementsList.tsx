import React, { useState } from 'react';
import type { MapAnnotations } from '../../../types/map-editor.types';

interface ElementsListProps {
    annotations: MapAnnotations;
    selectedId: string | null;
    onSelect: (id: string, type: 'waypoint' | 'path' | 'zone') => void;
}

// Helper to Group Items
const groupBy = <T extends any>(items: T[], key: keyof T | ((item: T) => string)) => {
    return items.reduce((acc, item) => {
        const groupKey = typeof key === 'function' ? key(item) : String(item[key]);
        if (!acc[groupKey]) acc[groupKey] = [];
        acc[groupKey].push(item);
        return acc;
    }, {} as Record<string, T[]>);
};

export const ElementsList: React.FC<ElementsListProps> = ({ annotations, selectedId, onSelect }) => {
    // 1. Group Waypoints by Type
    const waypointsByType = groupBy(annotations.waypoints, 'type');
    // User asked to "denote them with 0 instead of hiding them", so we need a master list.
    const allWaypointTypes = ['standard', 'charging', 'parking', 'pickup', 'dropoff'];

    // 2. Group Paths by Type
    const pathsByType = groupBy(annotations.paths, 'type');
    const allPathTypes = ['patrol', 'delivery', 'custom'];

    // 3. Group Zones by Type
    const zonesByType = groupBy(annotations.zones, 'type');
    const allZoneTypes = ['forbidden', 'speed_limit', 'restricted'];

    // Collapsible State (All open by default for now?)
    const [openSections, setOpenSections] = useState<Record<string, boolean>>({
        waypoints: false,
        paths: false,
        zones: false
    });

    const toggleSection = (section: string) => {
        setOpenSections(prev => ({ ...prev, [section]: !prev[section] }));
    };

    const renderItem = (id: string, label: string, type: 'waypoint' | 'path' | 'zone') => (
        <div
            key={id}
            onClick={() => onSelect(id, type)}
            className={`pr-2 py-1 text-xs cursor-pointer truncate ${selectedId === id
                ? 'bg-blue-600 text-white'
                : 'text-gray-400 hover:bg-gray-700 hover:text-gray-200'
                }`}
            style={{ paddingLeft: '48px' }} // Explicit indent for items
            title={label}
        >
            {label}
        </div>
    );

    const renderCategory = (
        title: string,
        items: any[], // Waypoint[] | Path[] | Zone[]
        typeCategory: string, // e.g., 'standard'
        itemType: 'waypoint' | 'path' | 'zone'
    ) => {
        const count = items.length;
        if (count === 0) {
            return (
                <div
                    key={typeCategory}
                    className="py-1 text-xs text-gray-600 select-none"
                    style={{ paddingLeft: '24px' }} // Explicit indent for empty category
                >
                    {title} (0)
                </div>
            );
        }

        return (
            <div key={typeCategory}>
                <div
                    className="py-1 text-xs text-gray-300 font-medium select-none bg-gray-800/50"
                    style={{ paddingLeft: '24px' }} // Explicit indent for category header
                >
                    {title} ({count})
                </div>
                <div>
                    {items.map(item => renderItem(item.id, item.name, itemType))}
                </div>
            </div>
        );
    };

    return (
        <div className="h-full flex flex-col text-sm select-none">
            <div className="p-3 bg-gray-800 border-b border-gray-700 font-bold text-gray-200 flex items-center justify-between">
                <span>Explorer</span>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar">

                {/* Waypoints Section */}
                <div className="border-b border-gray-700">
                    <div
                        className="px-3 py-2 bg-gray-800 hover:bg-gray-700 cursor-pointer flex justify-between items-center"
                        onClick={() => toggleSection('waypoints')}
                    >
                        <span className="font-semibold text-gray-200">Waypoints ({annotations.waypoints.length})</span>
                        <span className="text-xs text-gray-500">{openSections.waypoints ? '▼' : '▶'}</span>
                    </div>

                    {openSections.waypoints && (
                        <div className="pb-2">
                            {allWaypointTypes.map(type =>
                                renderCategory(
                                    type.charAt(0).toUpperCase() + type.slice(1),
                                    waypointsByType[type] || [],
                                    type,
                                    'waypoint'
                                )
                            )}
                        </div>
                    )}
                </div>

                {/* Paths Section */}
                <div className="border-b border-gray-700">
                    <div
                        className="px-3 py-2 bg-gray-800 hover:bg-gray-700 cursor-pointer flex justify-between items-center"
                        onClick={() => toggleSection('paths')}
                    >
                        <span className="font-semibold text-gray-200">Paths ({annotations.paths.length})</span>
                        <span className="text-xs text-gray-500">{openSections.paths ? '▼' : '▶'}</span>
                    </div>

                    {openSections.paths && (
                        <div className="pb-2">
                            {allPathTypes.map(type =>
                                renderCategory(
                                    type.charAt(0).toUpperCase() + type.slice(1),
                                    pathsByType[type] || [],
                                    type,
                                    'path'
                                )
                            )}
                        </div>
                    )}
                </div>

                {/* Zones Section */}
                <div className="border-b border-gray-700">
                    <div
                        className="px-3 py-2 bg-gray-800 hover:bg-gray-700 cursor-pointer flex justify-between items-center"
                        onClick={() => toggleSection('zones')}
                    >
                        <span className="font-semibold text-gray-200">Zones ({annotations.zones.length})</span>
                        <span className="text-xs text-gray-500">{openSections.zones ? '▼' : '▶'}</span>
                    </div>

                    {openSections.zones && (
                        <div className="pb-2">
                            {allZoneTypes.map(type =>
                                renderCategory(
                                    type.charAt(0).toUpperCase() + type.slice(1),
                                    zonesByType[type] || [],
                                    type,
                                    'zone'
                                )
                            )}
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
};

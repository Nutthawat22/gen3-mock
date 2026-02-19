import React from 'react';
import { MapEditor } from '../components/features/editor/MapEditor';

interface MapEditTabProps {
    rosbridgeUrl?: string;
}

export const MapEditTab: React.FC<MapEditTabProps> = () => {
    return (
        <div className="h-full w-full bg-black text-white">
            <MapEditor />
        </div>
    );
};

import React from 'react';
import { MapEditor } from '../components/features/editor/MapEditor';

interface MapEditPageProps {
    rosbridgeUrl?: string;
}

export const MapEditPage: React.FC<MapEditPageProps> = () => {
    return (
        <div className="h-full w-full bg-black text-white">
            <MapEditor />
        </div>
    );
};

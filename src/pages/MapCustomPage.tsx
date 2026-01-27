import React from 'react';
import { MapEditor } from '../components/editor/MapEditor';

// Define props for MapCustomPage if needed, or leave empty
interface MapCustomPageProps {
    rosbridgeUrl?: string;
}

export const MapCustomPage: React.FC<MapCustomPageProps> = () => {
    return (
        <div className="h-full w-full bg-black text-white">
            <MapEditor />
        </div>
    );
};

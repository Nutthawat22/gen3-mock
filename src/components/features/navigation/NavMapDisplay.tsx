import React from 'react';
import { MapCanvas } from '../../shared/map/MapCanvas';
import { useNavCommandContext } from '../../../contexts/NavCommandContext';

export const NavMapDisplay: React.FC = () => {
    const {
        mapImage,
        mapMetadata,
        waypoints,
        selectedWaypointId,
        robotPose,
        setSelectedWaypointId
    } = useNavCommandContext();

    return (
        <main className="flex-1 bg-black relative">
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
        </main>
    );
};

import { useState, useEffect } from 'react';
import { MapService } from '../api/service/MapService';
import { NavigationService } from '../api/service/NavigationService';
import { webSocketService } from '../api/service/WebSocketService';
import { occupancyGridToDataURL } from '../utils/mapParsers';
import { useMapEditor } from '../hooks/useMapEditor';
import type { MapMetadata, Waypoint } from '../types/map-editor.types';
import type { GoalPose } from '@/api/model/RobotInterfaces';
import { toast } from 'react-hot-toast';

export function useNavCommands() {
    const [waypoints, setWaypoints] = useState<Waypoint[]>([]);
    const [availableMaps, setAvailableMaps] = useState<string[]>([]);
    const [selectedMapName, setSelectedMapName] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [mapImage, setMapImage] = useState<string | null>(null);
    const [mapMetadata, setMapMetadata] = useState<MapMetadata | null>(null);
    const [robotPose, setRobotPose] = useState<{ x: number, y: number, yaw: number } | null>(null);
    const [navStatus, setNavStatus] = useState<string>('Idle');
    const [selectedWaypointId, setSelectedWaypointId] = useState<string | null>(null);

    const { loadMap } = useMapEditor();

    useEffect(() => {
        const unsubOdom = webSocketService.subscribeOdom((data: { x: number; y: number; yaw: number }) => {
            setRobotPose({ x: data.x, y: data.y, yaw: data.yaw });
        });

        const unsubMap = webSocketService.subscribeMap((data: any) => {
            console.log("Received map update from WebSocketService");
            const result = occupancyGridToDataURL(data);
            if (result) {
                setMapImage(result.dataUrl);
                setMapMetadata({
                    image: result.dataUrl,
                    resolution: data.info.resolution,
                    origin: [data.info.origin.position.x, data.info.origin.position.y, 0],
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

    const fetchMapList = async () => {
        try {
            const maps = await MapService.getMapList();
            setAvailableMaps(maps);
            if (maps.length > 0 && !selectedMapName) {
                setSelectedMapName(maps[0]);
            }
        } catch (e) {
            console.error("Failed to list maps via MapService:", e);
            toast.error("Failed to fetch map list from server.");
        }
    };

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
                toast.success(`Map '${selectedMapName}' loaded successfully`);
            }

        } catch (e: any) {
            console.error(e);
            toast.error(`Failed to load map: ${e.message}`);
        } finally {
            setIsLoading(false);
        }
    };

    const sendNavGoal = async () => {
        if (!selectedWaypointId) return;

        const target = waypoints.find(w => w.id === selectedWaypointId);
        if (!target) return;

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
            await NavigationService.sendGoal(goal);
            console.log("[NavCommands] Goal sent successfully.");
            toast.success(`Navigation goal sent: ${target.name}`);
        } catch (e: any) {
            console.error("[NavCommands] Failed to send goal:", e);
            const errorMsg = e.message || String(e);
            setNavStatus(`Failed: ${errorMsg}`);
            toast.error(`Failed to send navigation goal: ${errorMsg}`);
        }
    };

    const handleStop = async () => {
        setNavStatus('Stopping...');
        try {
            await NavigationService.stop();
            setNavStatus('Stopped (Manual)');
            toast.success('Navigation stopped');
        } catch (e: any) {
            console.error("[NavCommands] Failed to stop:", e);
            setNavStatus(`Stop Failed: ${e.message}`);
            toast.error(`Stop Failed: ${e.message}`);
        }
    };

    return {
        waypoints,
        availableMaps,
        selectedMapName,
        setSelectedMapName,
        isLoading,
        mapImage,
        mapMetadata,
        robotPose,
        navStatus,
        selectedWaypointId,
        setSelectedWaypointId,
        fetchMapList,
        handleLoadConfig,
        sendNavGoal,
        handleStop
    };
}

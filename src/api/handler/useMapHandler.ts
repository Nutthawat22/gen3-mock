import { useState, useCallback, useEffect } from 'react';
import { MapService } from '../service/MapService';

export const useMapHandler = () => {
    const [maps, setMaps] = useState<string[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchMaps = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const mapList = await MapService.getMaps();
            setMaps(mapList);
        } catch (err: any) {
            setError(err.message || 'Failed to fetch maps');
        } finally {
            setIsLoading(false);
        }
    }, []);

    const loadMap = useCallback(async (mapName: string) => {
        setIsLoading(true);
        setError(null);
        try {
            await MapService.loadMap(mapName);
            // Optionally refresh maps list or trigger other updates
        } catch (err: any) {
             setError(err.message || 'Failed to load map');
             throw err; // Re-throw to let component handle specific UI feedback if needed
        } finally {
            setIsLoading(false);
        }
    }, []);

    const saveMap = useCallback(async (mapName: string) => {
        setIsLoading(true);
        setError(null);
        try {
            await MapService.saveMap(mapName);
            // Refresh map list after save
            await fetchMaps();
        } catch (err: any) {
             setError(err.message || 'Failed to save map');
             throw err;
        } finally {
            setIsLoading(false);
        }
    }, [fetchMaps]);

    // Initial fetch
    useEffect(() => {
        fetchMaps();
    }, [fetchMaps]);

    return {
        maps,
        isLoading,
        error,
        fetchMaps,
        loadMap,
        saveMap
    };
};

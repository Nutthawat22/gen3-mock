import type { MapSavePayload } from "../model/CommonInterfaces";
import { apiClient } from "../client";

export const MapService = {
    getMapList: async (): Promise<string[]> => {
        return apiClient.get<string[]>('/map');
    },

    getMap: async (mapName: string): Promise<{ map_name: string; pgm_data: string; yaml_data: string; editor_custom?: string }> => {
        return apiClient.get<{ map_name: string; pgm_data: string; yaml_data: string; editor_custom?: string }>(`/map/${mapName}`);
    },

    loadMap: async (mapName: string): Promise<void> => {
        return apiClient.post<void>('/map', { map_name: mapName });
    },

    saveMap: async (payload: MapSavePayload): Promise<void> => {
        return apiClient.put<void>(`/map/${payload.map_name}`, payload); 
    },

    saveSlamMap: async (mapName: string): Promise<void> => {
        return apiClient.post<void>('/map/save_map', { map_name: mapName });
    }
};

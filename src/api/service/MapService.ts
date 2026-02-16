import type { ApiResponse } from "../model/CommonInterfaces";

import { AppConfig } from "../../config";

const API_Base_URL = AppConfig.API_BASE_URL;

export const MapService = {
    getMapList: async (): Promise<string[]> => {
        try {
            const response = await fetch(`${API_Base_URL}/map`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            interface GetMapListResponse {
                action: string;
                status: string;
                timestamps: string;
                payload: string[];
                error?: string;
            }
            
            const data = await response.json() as GetMapListResponse;
            
            if (data.status === 'success' && Array.isArray(data.payload)) {
                return data.payload;
            }
            throw new Error(data.error || 'Failed to fetch maps');
        } catch (error) {
            console.error('Error fetching maps:', error);
            throw error;
        }
    },

    getMap: async (mapName: string): Promise<{ map_name: string; pgm_data: string; yaml_data: string }> => {
        try {
            const response = await fetch(`${API_Base_URL}/map/${mapName}`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            interface GetMapResponse {
                action: string;
                status: string;
                timestamps: string;
                payload: {
                    map_name: string;
                    pgm_data: string;
                    yaml_data: string;
                    compressed: boolean;
                };
                error?: string;
            }

            const data = await response.json() as GetMapResponse;

            if (data.status === 'success' && data.payload) {
                return data.payload;
            }
            throw new Error(data.error || 'Failed to fetch map data');
        } catch (error) {
            console.error(`Error fetching map ${mapName}:`, error);
            throw error;
        }
    },

    loadMap: async (mapName: string): Promise<void> => {
        try {
            const response = await fetch(`${API_Base_URL}/map`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ map_name: mapName })
            });
             if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json() as ApiResponse;
            if (!data.success) {
                throw new Error(data.error || 'Failed to load map');
            }
        } catch (error) {
            console.error(`Error loading map ${mapName}:`, error);
            throw error;
        }
    },

    saveMap: async (mapName: string): Promise<void> => {
        try {
             const response = await fetch(`${API_Base_URL}/maps/save`, {
                method: 'POST',
                 headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ mapName })
             });
              if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
             const data = await response.json() as ApiResponse;
             if (!data.success) {
                 throw new Error(data.error || 'Failed to save map');
             }
        } catch (error) {
             console.error(`Error saving map ${mapName}:`, error);
             throw error;
        }
    }
};


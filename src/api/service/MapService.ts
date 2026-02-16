import type { ApiResponse } from "../model/CommonInterfaces";

// const API_Base_URL = `http://${window.location.hostname}:8000`;
const API_Base_URL = 'http://192.168.133.199:8000'; //endpoint for testing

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
        // ... (legacy loadMap implementation or remove if not needed)
        // Keeping it for now as user didn't ask to remove, but getMap is what we use for Editor
        try {
            const response = await fetch(`${API_Base_URL}/maps/load`, {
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


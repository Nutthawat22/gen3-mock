import type { ApiResponse, MapSavePayload } from "../model/CommonInterfaces";

import { AppConfig } from "../../config";

const API_Base_URL = AppConfig.API_BASE_URL;

export const MapService = {
    getMapList: async (): Promise<string[]> => {
        try {
            const response = await fetch(`${API_Base_URL}/map`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json() as any;
            
            if (data.status === 'success' && Array.isArray(data.payload)) {
                return data.payload;
            }
            if (data.success === true && Array.isArray(data.maps)) {
                return data.maps;
            }

            if (Array.isArray(data)) {
                 return data;
            }

            throw new Error(data.error || 'Failed to fetch maps (invalid format)');
        } catch (error) {
            console.error('Error fetching maps:', error);
            throw error;
        }
    },

    getMap: async (mapName: string): Promise<{ map_name: string; pgm_data: string; yaml_data: string; editor_custom?: string }> => {
        try {
            const response = await fetch(`${API_Base_URL}/map/${mapName}`);
            if (!response.ok) {
                const text = await response.text();
                throw new Error(`HTTP error! status: ${response.status}, body: ${text}`);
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
                    editor_custom?: string;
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
                const text = await response.text();
                throw new Error(`HTTP error! status: ${response.status}, body: ${text}`);
            }

            const text = await response.text();
            let data: ApiResponse;
            try {
                data = JSON.parse(text);
            } catch (e) {
                console.warn("Load map response was not JSON:", text);
                return; // Treat as success if 200 OK
            }

            // Check for success flag if present
            if (data && data.success === false) {
                 throw new Error(data.error || 'Failed to load map');
            }
        } catch (error) {
            console.error(`Error loading map ${mapName}:`, error);
            throw error;
        }
    },

    saveMap: async (payload: MapSavePayload): Promise<void> => {
        try {
             const response = await fetch(`${API_Base_URL}/map/${payload.map_name}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
             });
             if (!response.ok) {
                const text = await response.text();
                throw new Error(`HTTP error! status: ${response.status}, body: ${text}`);
            }
            
            const text = await response.text();
            let data: ApiResponse;
            try {
                data = JSON.parse(text);
            } catch (e) {

                console.warn("Save response was not JSON:", text);
                return;
            }

             if (data && data.success === false) {
                  throw new Error(data.error || 'Failed to save map (success=false)');
             }
             if (data && data.success === undefined) {
                 console.warn("Response missing 'success' field. Assuming success.", data);
             }
        } catch (error) {
             console.error(`Error saving map ${payload.map_name}:`, error);
             throw error;
        }
    },

    saveSlamMap: async (mapName: string): Promise<void> => {
        try {
            const response = await fetch(`${API_Base_URL}/map/save_map`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ map_name: mapName })
            });
            if (!response.ok) {
                const text = await response.text();
                throw new Error(`HTTP error! status: ${response.status}, body: ${text}`);
            }

            const text = await response.text();
            let data: ApiResponse;
            try {
                data = JSON.parse(text);
            } catch (e) {
                console.warn("Save S-LAM response was not JSON:", text);
                return; // Treat as success if 200 OK but not JSON
            }

            if (data && data.success === false) {
                throw new Error(data.error || 'Failed to save SLAM map');
            }
        } catch (error) {
            console.error(`Error saving SLAM map ${mapName}:`, error);
            throw error;
        }
    }
};


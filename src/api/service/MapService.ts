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

    saveMap: async (mapName: string, yamlContent: string, pgmData: Blob | string, jsonContent: string): Promise<void> => {
        try {
            // If pgmData is a Blob, convert to base64. If it's already a string, assume it's good (or handle accordingly).
            // Usually, JSON payloads are strings.
            let pgmBase64 = "";
            if (pgmData instanceof Blob) {
                const buffer = await pgmData.arrayBuffer();
                const bytes = new Uint8Array(buffer);
                // Convert to binary string
                // Note: large files might stack overflow with spread ...bytes. Use loop or reduce.
                let binary = '';
                const len = bytes.byteLength;
                for (let i = 0; i < len; i++) {
                    binary += String.fromCharCode(bytes[i]);
                }
                pgmBase64 = btoa(binary);
            } else {
                pgmBase64 = pgmData;
            }

             const response = await fetch(`${API_Base_URL}/map`, { // Changed to /map to match previous context or /maps/save? User said payload contains mapName...
                 // User request said: "bind the load button... response will be { payload: { map_name ... }}"
                 // For save, they said: "prepare the save map feature, it should contain these 4 things: mapName, yaml, pgm, and json"
                 // I will use POST /map for creating/updating a map.
                method: 'POST',
                 headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ 
                    map_name: mapName, 
                    yaml: yamlContent, 
                    pgm: pgmBase64, 
                    json: jsonContent 
                })
             });
              if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
             const data = await response.json() as any; // Cast to any or specific response type that includes status
             // Check generic success if available, or just assume ok if status 200
             if (data.status && data.status !== 'success') {
                 throw new Error(data.error || 'Failed to save map');
             }
        } catch (error) {
             console.error(`Error saving map ${mapName}:`, error);
             throw error;
        }
    }
};


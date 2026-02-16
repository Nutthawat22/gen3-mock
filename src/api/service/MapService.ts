import type { ApiResponse } from "../model/CommonInterfaces";

const API_Base_URL = `http://${window.location.hostname}:8000`;

export const MapService = {
    getMaps: async (): Promise<string[]> => {
        try {
            const response = await fetch(`${API_Base_URL}/maps`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json() as ApiResponse<{maps: string[]}>;
            if (data.success && data.data) {
                return data.data.maps;
            }
            throw new Error(data.error || 'Failed to fetch maps');
        } catch (error) {
            console.error('Error fetching maps:', error);
            throw error;
        }
    },

    loadMap: async (mapName: string): Promise<void> => {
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


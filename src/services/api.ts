export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

export const api = {
    maps: {
        list: async () => {
            const response = await fetch(`${API_BASE_URL}/maps`);
            return response.json();
        },
        load: async (mapName: string) => {
            const response = await fetch(`${API_BASE_URL}/maps/load`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mapName })
            });
            return response.json();
        },
        save: async (mapName: string, data?: { yaml?: string, pgm?: string, json?: any }) => {
            const response = await fetch(`${API_BASE_URL}/maps/save`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mapName, ...data })
            });
            return response.json();
        },
    },
    robot: {
        goal: async (pose: any) => {
            const response = await fetch(`${API_BASE_URL}/robot/goal`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pose })
            });
            return response.json();
        },
        stop: async () => {
            const response = await fetch(`${API_BASE_URL}/robot/stop`, {
                method: 'POST'
            });
            return response.json();
        }
    }
};

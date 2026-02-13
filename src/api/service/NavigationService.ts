import type { ApiResponse } from '../model/CommonInterfaces';
import type { GoalPose } from '../model/RobotInterfaces';

const API_Base_URL = 'http://localhost:8000';

export const NavigationService = {
    sendGoal: async (goal: GoalPose): Promise<void> => {
        try {
            const response = await fetch(`${API_Base_URL}/navigation/start`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(goal)
            });
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json() as ApiResponse;
            if (!data.success) {
                throw new Error(data.error || 'Failed to send navigation goal');
            }
        } catch (error) {
            console.error('Error sending navigation goal:', error);
            throw error;
        }
    },

    stop: async (): Promise<void> => {
        try {
            const response = await fetch(`${API_Base_URL}/navigation/stop`, {
                 method: 'POST'
            });
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json() as ApiResponse;
            if (!data.success) {
                throw new Error(data.error || 'Failed to stop robot');
            }
        } catch (error) {
            console.error('Error stopping robot:', error);
            throw error;
        }
    }
};


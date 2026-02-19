import type { GoalPose } from '../model/RobotInterfaces';

const API_Base_URL = 'http://localhost:8000';

interface RobotCommandResponse {
    status: string;
    action?: string;
    error?: string;
    payload?: any;
    timestamps?: string;
}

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

            const text = await response.text();

            if (!response.ok) {
                console.error(`Navigation API Error (${response.status}):`, text);
                throw new Error(`HTTP ${response.status}: ${text || 'Unknown Error'}`);
            }

            let data: RobotCommandResponse;
            try {
                data = JSON.parse(text);
            } catch (e) {
                console.error("Navigation API Response Not JSON:", text);
                throw new Error(`Invalid JSON Response: ${text.substring(0, 50)}...`);
            }

            // Check for 'status': 'success' (backend format) OR 'success': true (generic format)
            const isSuccess = (data.status === 'success') || ((data as any).success === true);
            
            if (!isSuccess) {
                throw new Error(data.error || `Backend reported failure: status=${data.status}`);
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

            const text = await response.text();

            if (!response.ok) {
                console.error(`Stop API Error (${response.status}):`, text);
                throw new Error(`HTTP ${response.status}: ${text || 'Unknown Error'}`);
            }

            let data: RobotCommandResponse;
            try {
                data = JSON.parse(text);
            } catch (e) {
               console.error("Stop API Response Not JSON:", text);
               throw new Error(`Invalid JSON Response: ${text.substring(0, 50)}...`);
            }

            const isSuccess = (data.status === 'success') || ((data as any).success === true);

            if (!isSuccess) {
                throw new Error(data.error || `Failed to stop robot: status=${data.status}`);
            }
        } catch (error) {
            console.error('Error stopping robot:', error);
            throw error;
        }
    }
};


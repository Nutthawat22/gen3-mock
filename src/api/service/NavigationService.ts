import type { GoalPose } from '../model/RobotInterfaces';
import { apiClient } from '../client';

export const NavigationService = {
    sendGoal: async (goal: GoalPose): Promise<void> => {
        return apiClient.post<void>('/navigation/start', goal);
    },

    stop: async (): Promise<void> => {
        return apiClient.post<void>('/navigation/stop');
    }
};

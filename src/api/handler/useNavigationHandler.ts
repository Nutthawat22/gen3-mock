import { useState, useCallback } from 'react';
import { NavigationService } from '../service/NavigationService';
import type { GoalPose } from '../model/RobotInterfaces';

export const useNavigationHandler = () => {
    const [isSending, setIsSending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const sendGoal = useCallback(async (goal: GoalPose) => {
        setIsSending(true);
        setError(null);
        try {
            await NavigationService.sendGoal(goal);
        } catch (err: any) {
            setError(err.message || 'Failed to send goal');
            throw err;
        } finally {
            setIsSending(false);
        }
    }, []);

    const stop = useCallback(async () => {
        setIsSending(true);
        setError(null);
        try {
            await NavigationService.stop();
        } catch (err: any) {
            setError(err.message || 'Failed to stop robot');
            throw err;
        } finally {
            setIsSending(false);
        }
    }, []);

    return {
        isSending,
        error,
        sendGoal,
        stop
    };
};

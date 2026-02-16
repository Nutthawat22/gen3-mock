// Global Configuration

// export const ROBOT_IP = '192.168.133.199';
export const ROBOT_IP = 'localhost';

export const AppConfig = {
    API_BASE_URL: `http://${ROBOT_IP}:8000`,
    WS_BASE_URL: `ws://${ROBOT_IP}:9090`,
};

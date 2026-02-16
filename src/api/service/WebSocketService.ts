import type { OccupancyGrid } from "../../types/map-editor.types";
import { AppConfig } from "../../config";

type MapUpdateCallback = (data: OccupancyGrid) => void;
type OdomUpdateCallback = (data: { x: number; y: number; yaw: number }) => void;

class WebSocketService {
    private static instance: WebSocketService;
    private mapWs: WebSocket | null = null;
    private odomWs: WebSocket | null = null;
    private mapSubscribers: Set<MapUpdateCallback> = new Set();
    private odomSubscribers: Set<OdomUpdateCallback> = new Set();

    private readonly WS_BASE_URL = AppConfig.WS_BASE_URL;
    private mapReconnectTimeout: any;
    private odomReconnectTimeout: any;

    private constructor() {
        // Private constructor for singleton
    }

    public static getInstance(): WebSocketService {
        if (!WebSocketService.instance) {
            WebSocketService.instance = new WebSocketService();
        }
        return WebSocketService.instance;
    }

    public connectMap() {
        if (this.mapWs?.readyState === WebSocket.OPEN) return;

        this.mapWs = new WebSocket(`${this.WS_BASE_URL}/ws/map`);

        this.mapWs.onopen = () => {
            console.log('✅ Connected to /ws/map');
        };

        this.mapWs.onmessage = async (event) => {
            try {
                const msg = JSON.parse(event.data);
                // Expected format: { header, info, data (base64) }
                if (msg.info && msg.data) {
                    const binaryString = atob(msg.data);
                    const len = binaryString.length;
                    const bytes = new Int8Array(len);
                    for (let i = 0; i < len; i++) {
                        bytes[i] = binaryString.charCodeAt(i);
                    }

                    const mapData: OccupancyGrid = {
                        info: msg.info,
                        data: bytes
                    };
                    
                    this.notifyMapSubscribers(mapData);
                }
            } catch (e) {
                console.error("Error parsing /ws/map message:", e);
            }
        };

        this.mapWs.onclose = () => {
            console.log('🔌 Disconnected from /ws/map, reconnecting...');
            this.mapReconnectTimeout = setTimeout(() => this.connectMap(), 3000);
        };

        this.mapWs.onerror = (e) => {
            console.error("❌ Error on /ws/map:", e);
            this.mapWs?.close();
        };
    }

    public connectOdom() {
        if (this.odomWs?.readyState === WebSocket.OPEN) return;

        this.odomWs = new WebSocket(`${this.WS_BASE_URL}/ws/odom`);

        this.odomWs.onopen = () => {
            console.log('✅ Connected to /ws/odom');
        };

        this.odomWs.onmessage = (event) => {
            try {
                const msg = JSON.parse(event.data);
                // Expected format: { x: 1, y: 2, yaw: 0, ... }
                if (typeof msg.x === 'number' && typeof msg.y === 'number' && typeof msg.yaw === 'number') {
                    this.notifyOdomSubscribers({
                        x: msg.x,
                        y: msg.y,
                        yaw: msg.yaw
                    });
                }
            } catch (e) {
                console.error("Error parsing /ws/odom message:", e);
            }
        };

        this.odomWs.onclose = () => {
            console.log('🔌 Disconnected from /ws/odom, reconnecting...');
            this.odomReconnectTimeout = setTimeout(() => this.connectOdom(), 3000);
        };

        this.odomWs.onerror = (e) => {
            console.error("❌ Error on /ws/odom:", e);
            this.odomWs?.close();
        };
    }

    public subscribeMap(callback: MapUpdateCallback) {
        this.mapSubscribers.add(callback);
        // If not connected, connect
        if (!this.mapWs || this.mapWs.readyState !== WebSocket.OPEN) {
            this.connectMap();
        }
        return () => this.mapSubscribers.delete(callback);
    }

    public subscribeOdom(callback: OdomUpdateCallback) {
        this.odomSubscribers.add(callback);
        if (!this.odomWs || this.odomWs.readyState !== WebSocket.OPEN) {
            this.connectOdom();
        }
        return () => this.odomSubscribers.delete(callback);
    }

    private notifyMapSubscribers(data: OccupancyGrid) {
        this.mapSubscribers.forEach(cb => cb(data));
    }

    private notifyOdomSubscribers(data: { x: number; y: number; yaw: number }) {
        this.odomSubscribers.forEach(cb => cb(data));
    }

    public close() {
        if (this.mapWs) this.mapWs.close();
        if (this.odomWs) this.odomWs.close();
        clearTimeout(this.mapReconnectTimeout);
        clearTimeout(this.odomReconnectTimeout);
    }
}

export const webSocketService = WebSocketService.getInstance();

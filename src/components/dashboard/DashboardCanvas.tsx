import { type CSSProperties } from 'react';
import GridLayout from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import { GridItemWrapper } from '../layout/GridItemWrapper';
import { getComponentById } from '../../config/componentRegistry';
import type { LayoutItem } from '../../types/dashboard';

interface DashboardCanvasProps {
    layoutItems: LayoutItem[];
    onLayoutChange: (layout: readonly any[]) => void;
    onRemoveItem: (itemId: string) => void;
    robotsData: Map<string, any>;
    selectedRobot: string;
    mapData: any;
    scanData: any;

    robots: any[];
    connected: boolean;
    error: string | null;
    channelCount: number;
    sidebarOpen: boolean;
    isEditable?: boolean;
}

export function DashboardCanvas({
    layoutItems,
    onLayoutChange,
    onRemoveItem,
    robotsData,
    selectedRobot,
    mapData,
    scanData,
    robots,
    connected,
    error,
    channelCount,
    sidebarOpen,
    isEditable = true
}: DashboardCanvasProps) {
    const getYaw = (q: any) => {
        if (!q) return 0;
        const siny_cosp = 2 * (q.w * q.z + q.x * q.y);
        const cosy_cosp = 1 - 2 * (q.y * q.y + q.z * q.z);
        return Math.atan2(siny_cosp, cosy_cosp);
    };

    const currentRobotOdom = robotsData.get(selectedRobot);
    const robotPose = currentRobotOdom ? {
        x: currentRobotOdom.pose?.pose?.position?.x || 0,
        y: currentRobotOdom.pose?.pose?.position?.y || 0,
        yaw: getYaw(currentRobotOdom.pose?.pose?.orientation)
    } : null;

    const renderComponent = (item: LayoutItem) => {
        const componentDef = getComponentById(item.componentType);
        if (!componentDef) return <div>Unknown component</div>;

        const Component = componentDef.component;

        // Prepare props based on component type
        const props: any = {};

        switch (item.componentType) {
            case 'position':
                props.robotData = currentRobotOdom;
                props.selectedRobot = selectedRobot;
                break;
            case 'velocity':
                props.robotData = currentRobotOdom;
                break;
            case 'laser-scan':
                props.scanData = scanData;
                break;
            case 'map':
                props.mapData = mapData;
                props.robotPose = robotPose;
                props.rosbridgeUrl = 'ws://localhost:9090';
                break;
            case 'fleet-map':
                props.mapData = mapData;
                props.robots = robots;
                break;
            case 'connection':
                props.connected = connected;
                props.error = error;
                props.channelCount = channelCount;
                break;
            case 'map-manager':
                props.rosbridgeUrl = 'ws://localhost:9090';
                break;
            case 'joystick':
                props.rosbridgeUrl = 'ws://localhost:9090';
                props.topic = '/cmd_vel';
                break;
        }

        return (
            <GridItemWrapper onRemove={() => onRemoveItem(item.i)} showControls={isEditable}>
                <Component {...props} />
            </GridItemWrapper>
        );
    };

    const processedLayoutItems = layoutItems.map(item => ({
        ...item,
        static: !isEditable,
        isDraggable: isEditable,
        isResizable: isEditable
    }));

    return (
        <div style={containerStyle}>
            <GridLayout
                {...{
                    className: "layout",
                    layout: processedLayoutItems,
                    cols: 12,
                    rowHeight: 80,
                    width: window.innerWidth - (sidebarOpen ? 280 : 0) - 32 - 64, // Subtract 64px for nav sidebar
                    onLayoutChange: onLayoutChange,
                    compactType: "vertical",
                    preventCollision: false,
                    isDraggable: isEditable,
                    isResizable: isEditable
                } as any}
            >
                {processedLayoutItems.map(item => (
                    <div key={item.i}>
                        {renderComponent(item)}
                    </div>
                ))}
            </GridLayout>
        </div>
    );
}

const containerStyle: CSSProperties = {
    padding: 'var(--spacing-lg)',
    minHeight: '100vh'
};

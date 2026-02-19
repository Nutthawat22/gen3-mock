import { type CSSProperties } from 'react';
import GridLayout from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import { GridItemWrapper } from '../../layout/GridItemWrapper';
import { getComponentById } from '../../../config/componentRegistry';
import type { LayoutItem } from '../../../types/dashboard';

interface DashboardCanvasProps {
    layoutItems: LayoutItem[];
    onLayoutChange: (layout: readonly any[]) => void;
    onRemoveItem: (itemId: string) => void;
    sidebarOpen: boolean;
    isEditable?: boolean;
}

export function DashboardCanvas({
    layoutItems,
    onLayoutChange,
    onRemoveItem,
    sidebarOpen,
    isEditable = true
}: DashboardCanvasProps) {
    const renderComponent = (item: LayoutItem) => {
        const componentDef = getComponentById(item.componentType);
        if (!componentDef) return <div>Unknown component</div>;

        const Component = componentDef.component;

        // Prepare props based on component type
        const props: any = {};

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

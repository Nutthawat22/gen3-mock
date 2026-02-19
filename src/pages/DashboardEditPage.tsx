import React, { useState } from 'react';
import { DashboardCanvas } from '../components/features/dashboard/DashboardCanvas';
import { DashboardToolbar } from '../components/layout/DashboardToolbar';
import { ComponentLibrary } from '../components/features/dashboard/ComponentLibrary';
import type { LayoutItem, ComponentType } from '../types/dashboard';

interface DashboardEditPageProps {
    layoutItems: LayoutItem[];
    onLayoutChange: (items: readonly LayoutItem[]) => void;
    onRemoveItem: (id: string) => void;
    onAddComponent: (type: ComponentType, defaultSize: { w: number; h: number; minW?: number; minH?: number }) => void;
    onReset: () => void;
    onSave: () => void;
}

export const DashboardEditPage: React.FC<DashboardEditPageProps> = ({
    layoutItems,
    onLayoutChange,
    onRemoveItem,
    onAddComponent,
    onReset,
    onSave
}) => {
    const [sidebarOpen, setSidebarOpen] = useState(false);

    return (
        <div style={{ height: '100%', width: '100%', position: 'relative' }}>
            <ComponentLibrary
                onAddComponent={onAddComponent}
                isOpen={sidebarOpen}
                onToggle={() => setSidebarOpen(!sidebarOpen)}
            />

            <div style={{
                paddingLeft: sidebarOpen ? '280px' : '0px',
                transition: 'padding-left 0.3s ease',
                height: '100%',
                display: 'flex',
                flexDirection: 'column'
            }}>
                <DashboardToolbar
                    onReset={onReset}
                    onSave={onSave}
                />

                <div style={{ flex: 1, position: 'relative' }}>
                    <DashboardCanvas
                        layoutItems={layoutItems}
                        onLayoutChange={onLayoutChange}
                        onRemoveItem={onRemoveItem}
                        sidebarOpen={sidebarOpen}
                        isEditable={true}
                    />
                </div>
            </div>
        </div>
    );
};

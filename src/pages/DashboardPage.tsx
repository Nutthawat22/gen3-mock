import React from 'react';
import { DashboardCanvas } from '../components/features/dashboard/DashboardCanvas';
import type { LayoutItem } from '../types/dashboard';

interface DashboardPageProps {
    layoutItems: LayoutItem[];
    onLayoutChange: (items: readonly LayoutItem[]) => void;
    onRemoveItem: (id: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
    layoutItems,
    onLayoutChange,
    onRemoveItem
}) => {
    return (
        <div style={{
            height: '100%',
            width: '100%',
            position: 'relative'
        }}>
            <DashboardCanvas
                layoutItems={layoutItems}
                onLayoutChange={onLayoutChange}
                onRemoveItem={onRemoveItem}
                sidebarOpen={false}
                isEditable={false}
            />
        </div>
    );
};

import { useState, useEffect, useCallback } from 'react';
import type { DashboardLayout, LayoutItem } from '../types/dashboard';

const STORAGE_KEY = 'dashboard-layout';

const DEFAULT_LAYOUT: DashboardLayout = {
  items: [
    { i: 'item-0', x: 0, y: 0, w: 3, h: 1, minW: 2, minH: 1, componentType: 'connection' },
    { i: 'item-1', x: 0, y: 1, w: 4, h: 3, minW: 3, minH: 2, componentType: 'fleet-map' },
    { i: 'item-2', x: 4, y: 1, w: 4, h: 4, minW: 3, minH: 3, componentType: 'map' },
    { i: 'item-3', x: 0, y: 4, w: 2, h: 2, minW: 2, minH: 2, componentType: 'position' },
    { i: 'item-4', x: 2, y: 4, w: 2, h: 2, minW: 2, minH: 2, componentType: 'velocity' },
    { i: 'item-5', x: 4, y: 5, w: 2, h: 2, minW: 2, minH: 2, componentType: 'laser-scan' }
  ],
  nextId: 7
};

export function useLayoutState() {
  const [layout, setLayout] = useState<DashboardLayout>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_LAYOUT;
    } catch {
      return DEFAULT_LAYOUT;
    }
  });

  // Save to localStorage whenever layout changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
    } catch (error) {
      console.error('Failed to save layout:', error);
    }
  }, [layout]);

  const addComponent = useCallback((componentType: string, defaultSize: { w: number; h: number; minW?: number; minH?: number }) => {
    setLayout(prev => {
      const newItem: LayoutItem = {
        i: `item-${prev?.nextId || 0}`,
        x: 0,
        y: Infinity, // Place at bottom
        w: defaultSize.w,
        h: defaultSize.h,
        minW: defaultSize.minW,
        minH: defaultSize.minH,
        componentType
      };

      const currentItems = Array.isArray(prev?.items) ? prev.items : [];
      const currentNextId = prev?.nextId || 0;

      return {
        items: [...currentItems, newItem],
        nextId: currentNextId + 1
      };
    });
  }, []);

  const removeComponent = useCallback((itemId: string) => {
    setLayout(prev => {
      if (!prev || !Array.isArray(prev.items)) return prev || DEFAULT_LAYOUT;
      
      return {
        ...prev,
        items: prev.items.filter(item => item.i !== itemId)
      };
    });
  }, []);

  const updateLayout = useCallback((newLayout: readonly any[]) => {
    setLayout(prev => {
      if (!prev || !Array.isArray(prev.items)) return prev || DEFAULT_LAYOUT;
      
      const updatedItems = prev.items.map(item => {
        const updated = newLayout.find((l: any) => l.i === item.i);
        if (updated) {
          return {
            ...item,
            x: updated.x,
            y: updated.y,
            w: updated.w,
            h: updated.h
          };
        }
        return item;
      });

      return {
        ...prev,
        items: updatedItems
      };
    });
  }, []);

  const resetLayout = useCallback(() => {
    setLayout(DEFAULT_LAYOUT);
  }, []);

  return {
    layout,
    addComponent,
    removeComponent,
    updateLayout,
    resetLayout
  };
}

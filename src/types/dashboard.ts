import type { ReactNode } from 'react';

export interface ComponentDefinition {
  id: string;
  name: string;
  icon: string;
  description: string;
  defaultSize: {
    w: number;
    h: number;
    minW?: number;
    minH?: number;
  };
  component: (props: any) => ReactNode;
  category: 'map' | 'data' | 'camera' | 'control' | 'status';
}

export type ComponentType = string;

export interface LayoutItem {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minW?: number;
  minH?: number;
  componentType: string;
}

export interface DashboardLayout {
  items: LayoutItem[];
  nextId: number;
}

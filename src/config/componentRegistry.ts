import type { ComponentDefinition } from '../types/dashboard';
import { PositionWidget } from '../components/features/dashboard/widgets/PositionWidget';
import { VelocityWidget } from '../components/features/dashboard/widgets/VelocityWidget';
import { LaserScanWidget } from '../components/features/dashboard/widgets/LaserScanWidget';

import { MapWidget } from '../components/features/dashboard/widgets/MapWidget';
import { FleetMapWidget } from '../components/features/dashboard/widgets/FleetMapWidget';
import { ConnectionWidget } from '../components/features/dashboard/widgets/ConnectionWidget';
import { MapManagerWidget } from '../components/features/dashboard/widgets/MapManagerWidget';
import { Joystick } from '../components/features/dashboard/widgets/Joystick';

export const COMPONENT_REGISTRY: ComponentDefinition[] = [
  {
    id: 'position',
    name: 'Position',
    icon: '📍',
    description: 'Robot position and orientation',
    category: 'data',
    defaultSize: { w: 2, h: 2, minW: 2, minH: 2 },
    component: PositionWidget
  },
  {
    id: 'velocity',
    name: 'Velocity',
    icon: '⚡',
    description: 'Linear and angular velocity',
    category: 'data',
    defaultSize: { w: 2, h: 2, minW: 2, minH: 2 },
    component: VelocityWidget
  },
  {
    id: 'laser-scan',
    name: 'Laser Scan',
    icon: '🎯',
    description: 'Laser scan data',
    category: 'data',
    defaultSize: { w: 2, h: 2, minW: 2, minH: 2 },
    component: LaserScanWidget
  },

  {
    id: 'map',
    name: 'Map Viewer',
    icon: '🗺️',
    description: 'Interactive map with joystick',
    category: 'map',
    defaultSize: { w: 4, h: 4, minW: 3, minH: 3 },
    component: MapWidget
  },
  {
    id: 'fleet-map',
    name: 'Fleet Map',
    icon: '🤖',
    description: 'Multi-robot fleet view',
    category: 'map',
    defaultSize: { w: 4, h: 3, minW: 3, minH: 2 },
    component: FleetMapWidget
  },
  {
    id: 'connection',
    name: 'Connection Status',
    icon: '📡',
    description: 'Foxglove connection status',
    category: 'status',
    defaultSize: { w: 3, h: 1, minW: 2, minH: 1 },
    component: ConnectionWidget
  },
  {
    id: 'map-manager',
    name: 'Map Manager',
    icon: '💾',
    description: 'Save and load maps',
    category: 'control',
    defaultSize: { w: 3, h: 3, minW: 2, minH: 2 },
    component: MapManagerWidget
  },
  {
    id: 'joystick',
    name: 'Robot Joystick',
    icon: '🎮',
    description: 'Manual robot control',
    category: 'control',
    defaultSize: { w: 2, h: 3, minW: 2, minH: 2 },
    component: Joystick
  }
];

export function getComponentById(id: string): ComponentDefinition | undefined {
  return COMPONENT_REGISTRY.find(comp => comp.id === id);
}

export function getComponentsByCategory(category: string): ComponentDefinition[] {
  return COMPONENT_REGISTRY.filter(comp => comp.category === category);
}

import { useEffect, useState, useRef } from 'react';
import { useROSBridge } from './services/ros/useROSBridge';
import { useLayoutState } from './hooks/useLayoutState';
import { ComponentLibrary } from './components/dashboard/ComponentLibrary';
import { DashboardCanvas } from './components/dashboard/DashboardCanvas';
import { DashboardToolbar } from './components/layout/DashboardToolbar';
import { NavigationSidebar } from './components/layout/NavigationSidebar';
import { MapCustomPage } from './pages/MapCustomPage';
import { NavCommandsPage } from './pages/NavCommandsPage';
import { MapEditorProvider } from './contexts/MapEditorContext';

const ROBOT_COLORS = ['#00ff00', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

import { AppConfig } from './config';

// ...

function App() {
  const { connected, error, channels, subscribe } = useROSBridge(AppConfig.WS_BASE_URL);
  const { layout, addComponent, removeComponent, updateLayout, resetLayout } = useLayoutState();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activePage, setActivePage] = useState<import('./components/layout/NavigationSidebar').Page>('view');

  const [robotsData, setRobotsData] = useState<Map<string, any>>(new Map());
  const [detectedRobots, setDetectedRobots] = useState<string[]>([]);
  const [mapData, setMapData] = useState<any>(null);
  const [scanData, setScanData] = useState<any>(null);

  const [selectedRobot, setSelectedRobot] = useState<string>('robot1');

  const getYaw = (q: any) => {
    if (!q) return 0;
    const siny_cosp = 2 * (q.w * q.z + q.x * q.y);
    const cosy_cosp = 1 - 2 * (q.y * q.y + q.z * q.z);
    return Math.atan2(siny_cosp, cosy_cosp);
  };

  // Detect robots from available topics
  useEffect(() => {
    if (!connected || channels.length === 0) return;

    const robotNamespaces = new Set<string>();

    channels.forEach(ch => {
      const match = ch.topic.match(/^\/(robot\d+)\/odom$/);
      if (match) {
        robotNamespaces.add(match[1]);
      }
    });

    const foundRobots = Array.from(robotNamespaces).sort();

    // Also check for non-namespaced odom (single robot)
    if (channels.some(ch => ch.topic === '/odom')) {
      foundRobots.push('default');
    }

    setDetectedRobots(foundRobots);

    if (foundRobots.length > 0 && !foundRobots.includes(selectedRobot)) {
      setSelectedRobot(foundRobots[0]);
    }
  }, [connected, channels, selectedRobot]);

  const robotsDataRef = useRef<Map<string, any>>(new Map());
  const scanDataRef = useRef<any>(null);

  // Throttled update loop (10Hz) to prevent UI lag
  useEffect(() => {
    const interval = setInterval(() => {
      // triggers re-render with latest data at 10Hz
      setRobotsData(new Map(robotsDataRef.current));

      if (scanDataRef.current) {
        setScanData(scanDataRef.current);
      }


    }, 100);
    return () => clearInterval(interval);
  }, []);

  // Subscribe to all detected robots
  useEffect(() => {
    if (!connected || channels.length === 0) return;

    if (detectedRobots.length > 0) {
      // Multi-robot setup
      detectedRobots.forEach((robotNamespace) => {
        const odomTopic = robotNamespace === 'default' ? '/odom' : `/${robotNamespace}/odom`;
        subscribe(odomTopic, (data) => {
          robotsDataRef.current.set(robotNamespace, data);
        });
      });

      // Use first robot for scan/camera
      const firstRobot = detectedRobots[0];
      const scanTopic = firstRobot === 'default' ? '/scan' : `/${firstRobot}/scan`;
      subscribe(scanTopic, (data) => { scanDataRef.current = data; });

    }

    // Map data changes rarely, so it's fine to set directly, or throttle it too if needed
    subscribe('/map', setMapData);
  }, [connected, channels, detectedRobots, subscribe]);

  // Build robots array for fleet view
  const robots = detectedRobots.map((namespace, index) => {
    const odomData = robotsData.get(namespace);
    if (!odomData) return null;

    return {
      id: namespace,
      name: namespace === 'default' ? 'Robot 1 (Main)' : namespace.replace('robot', 'Robot '),
      x: odomData.pose?.pose?.position?.x || 0,
      y: odomData.pose?.pose?.position?.y || 0,
      yaw: getYaw(odomData.pose?.pose?.orientation),
      color: ROBOT_COLORS[index % ROBOT_COLORS.length]
    };
  }).filter(Boolean) as any[];

  const handleSave = () => {
    // Layout is automatically saved to localStorage via useLayoutState
    alert('Layout saved successfully!');
  };

  useEffect(() => {
    if (activePage !== 'edit') {
      setSidebarOpen(false);
    }
  }, [activePage]);

  return (
    <div>
      {activePage === 'edit' && (
        <ComponentLibrary
          onAddComponent={addComponent}
          isOpen={sidebarOpen}
          onToggle={() => setSidebarOpen(!sidebarOpen)}
        />
      )}

      <NavigationSidebar
        activePage={activePage}
        onNavigate={setActivePage}
      />

      <div style={{
        marginLeft: '64px', // Space for navigation sidebar
        paddingLeft: sidebarOpen && activePage === 'edit' ? '280px' : '0px',
        transition: 'padding-left 0.3s ease'
      }}>
        <MapEditorProvider>
          {activePage === 'edit' && (
            <DashboardToolbar
              onReset={resetLayout}
              onSave={handleSave}
            />
          )}

          {(activePage === 'view' || activePage === 'edit') && (
            <DashboardCanvas
              layoutItems={layout?.items || []}
              onLayoutChange={updateLayout}
              onRemoveItem={removeComponent}
              robotsData={robotsData}
              selectedRobot={selectedRobot}
              mapData={mapData}
              scanData={scanData}
              robots={robots}
              connected={connected}
              error={error}
              channelCount={channels.length}
              sidebarOpen={sidebarOpen}
              isEditable={activePage === 'edit'}
            />
          )}

          {activePage === 'map' && (
            <MapCustomPage />
          )}

          {activePage === 'nav' && (
            <NavCommandsPage />
          )}
        </MapEditorProvider>
      </div>
    </div>
  );
}

export default App;

import { useEffect, useState } from 'react';
import { useLayoutState } from './hooks/useLayoutState';
import { ComponentLibrary } from './components/dashboard/ComponentLibrary';
import { DashboardToolbar } from './components/layout/DashboardToolbar';
import { NavigationSidebar } from './components/layout/NavigationSidebar';
import { MapCustomPage } from './pages/MapCustomPage';
import { NavCommandsPage } from './pages/NavCommandsPage';
import { MapEditorProvider } from './contexts/MapEditorContext';
import { DashboardCanvas } from './components/dashboard/DashboardCanvas';

function App() {
  const { layout, addComponent, removeComponent, updateLayout, resetLayout } = useLayoutState();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activePage, setActivePage] = useState<import('./components/layout/NavigationSidebar').Page>('view');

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
              sidebarOpen={sidebarOpen}
              isEditable={activePage === 'edit'} />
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

import { useState } from 'react';
import { useLayoutState } from './hooks/useLayoutState';
import { NavigationSidebar } from './components/layout/NavigationSidebar';
import { MapEditPage } from './pages/MapEditPage';
import { NavCommandPage } from './pages/NavCommandPage';
import { DashboardPage } from './pages/DashboardPage';
import { DashboardEditPage } from './pages/DashboardEditPage';
import { MapEditorProvider } from './contexts/MapEditorContext';

function App() {
  const { layout, addComponent, removeComponent, updateLayout, resetLayout } = useLayoutState();
  const [activePage, setActivePage] = useState<import('./components/layout/NavigationSidebar').Page>('view');

  const handleSave = () => {
    alert('Layout saved successfully!');
  };

  return (
    <div>
      <NavigationSidebar
        activePage={activePage}
        onNavigate={setActivePage}
      />

      <div style={{
        marginLeft: '64px',
        height: '100vh',
        overflow: 'hidden'
      }}>
        <MapEditorProvider>
          {activePage === 'view' && (
            <DashboardPage
              layoutItems={layout?.items || []}
              onLayoutChange={updateLayout}
              onRemoveItem={removeComponent}
            />
          )}

          {activePage === 'edit' && (
            <DashboardEditPage
              layoutItems={layout?.items || []}
              onLayoutChange={updateLayout}
              onRemoveItem={removeComponent}
              onAddComponent={addComponent}
              onReset={resetLayout}
              onSave={handleSave}
            />
          )}

          {activePage === 'map' && (
            <MapEditPage />
          )}

          {activePage === 'nav' && (
            <NavCommandPage />
          )}
        </MapEditorProvider>
      </div>
    </div>
  );
}

export default App;

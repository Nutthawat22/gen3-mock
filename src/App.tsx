import { useState } from 'react';
import { Toaster, toast } from 'react-hot-toast';
import { useLayoutState } from './hooks/useLayoutState';
import { NavigationSidebar } from './components/layout/NavigationSidebar';
import { MapEditTab } from './tabs/MapEditTab';
import { NavCommandTab } from './tabs/NavCommandTab';
import { DashboardTab } from './tabs/DashboardTab';
import { DashboardEditTab } from './tabs/DashboardEditTab';
import { MapEditorProvider } from './contexts/MapEditorContext';

function App() {
  const { layout, addComponent, removeComponent, updateLayout, resetLayout } = useLayoutState();
  const [activeTab, setActiveTab] = useState<import('./components/layout/NavigationSidebar').Tab>('view');

  const handleSave = () => {
    toast.success('Layout saved successfully!');
  };

  return (
    <div>
      <Toaster position="top-right" />
      <NavigationSidebar
        activeTab={activeTab}
        onNavigate={setActiveTab}
      />

      <div style={{
        marginLeft: '64px',
        height: '100vh',
        overflow: 'hidden'
      }}>
        <MapEditorProvider>
          {activeTab === 'view' && (
            <DashboardTab
              layoutItems={layout?.items || []}
              onLayoutChange={updateLayout}
              onRemoveItem={removeComponent}
            />
          )}

          {activeTab === 'edit' && (
            <DashboardEditTab
              layoutItems={layout?.items || []}
              onLayoutChange={updateLayout}
              onRemoveItem={removeComponent}
              onAddComponent={addComponent}
              onReset={resetLayout}
              onSave={handleSave}
            />
          )}

          {activeTab === 'map' && (
            <MapEditTab />
          )}

          {activeTab === 'nav' && (
            <NavCommandTab />
          )}
        </MapEditorProvider>
      </div>
    </div>
  );
}

export default App;

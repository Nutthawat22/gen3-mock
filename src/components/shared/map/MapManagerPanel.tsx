import { useState } from 'react';
import { useMapManager } from '../../../hooks/useMapManager';
import { Card } from '../common/Card';
import { toast } from 'react-hot-toast';
import type { CSSProperties } from 'react';

interface MapManagerPanelProps {
    rosbridgeUrl: string;
}

export function MapManagerPanel({ rosbridgeUrl }: MapManagerPanelProps) {
    const { saveMap, loadSlamMap, loading, lastAction } = useMapManager({ rosbridgeUrl });
    const [mapName, setMapName] = useState('');
    const [actionType, setActionType] = useState<'save' | 'load' | null>(null);

    const handleSave = async () => {
        if (!mapName.trim()) {
            toast.error('Please enter a map name');
            return;
        }
        setActionType('save');
        try {
            await saveMap(mapName);
            // toast.success is handled in useMapManager if it throws/returns, but useMapManager sets lastAction.
            // Let's assume useMapManager might need updates or we just trust lastAction for now, 
            // but the plan said "Replace validation alerts".
            // Actually, useMapManager catches errors and sets lastAction. 
            // For better UX, we should probably show toasts here if we can, or update useMapManager.
            // However, useMapManager is a hook. Let's stick to replacing the explicit alerts in THIS file first.
            // The plan said: "Replace validation alerts ... replace lastAction status updates with toast... where appropriate decision: Add toasts for immediate feedback"
            // Since saveMap is async (I recall), we can toast here if it returns promise.
            // Looking at useMapManager: it catches errors. 
            // I'll stick to replacing the alerts for input validation as a safe first step, 
            // and rely on the hook's lastAction for now to avoid refactoring the hook logic too deeply in this step unless necessary.
            // Wait, I can see useMapManager in context. It swallows errors. 
            // I will add a toast here for validation failure.
        } catch (e) {
            // saveMap catches its own errors.
        }
    };

    const handleLoad = () => {
        if (!mapName.trim()) {
            toast.error('Please enter a map name');
            return;
        }
        setActionType('load');
        loadSlamMap(mapName);
    };

    return (
        <Card title="Map Manager" icon="💾">
            <div style={{ marginBottom: '15px' }}>
                <label style={labelStyle}>Map Name:</label>
                <input
                    type="text"
                    placeholder="e.g., house_floor_1"
                    value={mapName}
                    onChange={(e) => setMapName(e.target.value)}
                    style={inputStyle}
                    disabled={loading}
                    onKeyPress={(e) => e.key === 'Enter' && handleSave()}
                />
            </div>

            <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
                <button
                    onClick={handleSave}
                    disabled={loading || !mapName.trim()}
                    style={{
                        ...buttonStyle,
                        backgroundColor: mapName.trim() && !loading ? '#10b981' : '#334155'
                    }}
                >
                    {loading && actionType === 'save' ? '⏳ Saving...' : '💾 Save'}
                </button>
                <button
                    onClick={handleLoad}
                    disabled={true} // Disable Load for now as removed WS
                    title="Load via API coming soon"
                    style={{
                        ...buttonStyle,
                        backgroundColor: '#334155',
                        cursor: 'not-allowed',
                        opacity: 0.7
                    }}
                >
                    📂 Load (Legacy)
                </button>
            </div>

            {lastAction && (
                <div style={statusMessageStyle}>
                    {lastAction}
                </div>
            )}

            <div style={helpStyle}>
                <div style={{ fontSize: '10px', color: '#64748b' }}>
                    Maps saved to: ~/maps/<br />
                    Files: .posegraph + .data + .pgm
                </div>
            </div>
        </Card>
    );
}

const labelStyle: CSSProperties = {
    display: 'block',
    fontSize: '12px',
    color: '#94a3b8',
    marginBottom: '5px'
};

const inputStyle: CSSProperties = {
    width: '100%',
    padding: '8px 12px',
    backgroundColor: '#0f172a',
    border: '1px solid #475569',
    borderRadius: '5px',
    color: 'white',
    fontSize: '14px',
    fontFamily: 'monospace'
};

const buttonStyle: CSSProperties = {
    flex: 1,
    padding: '10px',
    border: 'none',
    borderRadius: '5px',
    color: 'white',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s'
};

const statusMessageStyle: CSSProperties = {
    padding: '8px',
    backgroundColor: '#0f172a',
    borderRadius: '5px',
    fontSize: '11px',
    textAlign: 'center',
    border: '1px solid #334155'
};

const helpStyle: CSSProperties = {
    marginTop: '15px',
    paddingTop: '10px',
    borderTop: '1px solid #334155',
    textAlign: 'center'
};
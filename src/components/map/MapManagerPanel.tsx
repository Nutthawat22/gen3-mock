import { useState } from 'react';
import { useMapManager } from '../../hooks/useMapManager';
import { Card } from '../common/Card';
import type { CSSProperties } from 'react';

interface MapManagerPanelProps {
    rosbridgeUrl: string;
}

export function MapManagerPanel({ rosbridgeUrl }: MapManagerPanelProps) {
    const { saveMap, loadSlamMap, loading, lastAction, connected } = useMapManager({ rosbridgeUrl });
    const [mapName, setMapName] = useState('');
    const [actionType, setActionType] = useState<'save' | 'load' | null>(null);

    const handleSave = () => {
        if (!mapName.trim()) {
            alert('Please enter a map name');
            return;
        }
        setActionType('save');
        saveMap(mapName);
    };

    const handleLoad = () => {
        if (!mapName.trim()) {
            alert('Please enter a map name');
            return;
        }
        setActionType('load');
        loadSlamMap(mapName);
    };

    return (
        <Card title="Map Manager" icon="💾">
            <div style={{
                marginBottom: '15px',
                padding: '8px',
                backgroundColor: connected ? '#064e3b' : '#7f1d1d',
                borderRadius: '5px',
                fontSize: '12px',
                textAlign: 'center'
            }}>
                {connected ? '✅ Connected' : '❌ Not Connected'}
            </div>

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
                    disabled={loading || !connected || !mapName.trim()}
                    style={{
                        ...buttonStyle,
                        backgroundColor: connected && mapName.trim() && !loading ? '#10b981' : '#334155'
                    }}
                >
                    {loading && actionType === 'save' ? '⏳ Saving...' : '💾 Save'}
                </button>
                <button
                    onClick={handleLoad}
                    disabled={loading || !connected || !mapName.trim()}
                    style={{
                        ...buttonStyle,
                        backgroundColor: connected && mapName.trim() && !loading ? '#3b82f6' : '#334155'
                    }}
                >
                    {loading && actionType === 'load' ? '⏳ Loading...' : '📂 Load'}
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
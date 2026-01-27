import type { CSSProperties } from 'react';

interface ConnectionStatusProps {
    connected: boolean;
    error?: string;
    channelCount: number;
    onToggleTopics?: () => void;
    onToggleDebug?: () => void;
    showingTopics?: boolean;
}

export function ConnectionStatus({
    connected,
    error,
    channelCount,
    onToggleTopics,
    onToggleDebug,
    showingTopics
}: ConnectionStatusProps) {
    return (
        <>
            <div style={{
                ...statusBarStyle,
                backgroundColor: connected ? '#064e3b' : '#7f1d1d',
            }}>
                <span>{connected ? '✅ Connected' : '❌ Disconnected'}</span>
                {connected && (
                    <div style={{ display: 'flex', gap: '10px' }}>
                        {onToggleTopics && (
                            <button onClick={onToggleTopics} style={buttonStyle}>
                                {showingTopics ? 'Hide' : 'Show'} Topics ({channelCount})
                            </button>
                        )}
                        {onToggleDebug && (
                            <button onClick={onToggleDebug} style={buttonStyle}>
                                Debug
                            </button>
                        )}
                    </div>
                )}
            </div>

            {error && (
                <div style={errorStyle}>
                    {error}
                </div>
            )}
        </>
    );
}

const statusBarStyle: CSSProperties = {
    padding: '10px',
    margin: '10px 0',
    borderRadius: '5px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '10px'
};

const buttonStyle: CSSProperties = {
    backgroundColor: '#1e293b',
    color: 'white',
    border: '1px solid #334155',
    padding: '5px 10px',
    borderRadius: '3px',
    cursor: 'pointer',
    fontSize: '12px'
};

const errorStyle: CSSProperties = {
    padding: '10px',
    margin: '10px 0',
    backgroundColor: '#7f1d1d',
    borderRadius: '5px'
};
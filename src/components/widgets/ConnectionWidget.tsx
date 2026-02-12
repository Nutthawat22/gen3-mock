import { useState } from 'react';
import { ConnectionStatus } from '../common/ConnectionStatus';
import type { CSSProperties } from 'react';

interface ConnectionWidgetProps {
    connected: boolean;
    error: string | null;
}

export function ConnectionWidget({ connected, error }: ConnectionWidgetProps) {
    const [showTopics, setShowTopics] = useState(false);

    return (
        <div style={containerStyle}>
            <ConnectionStatus
                connected={connected}
                error={error || undefined}
                onToggleTopics={() => setShowTopics(!showTopics)}
                showingTopics={showTopics}
            />
        </div>
    );
}

const containerStyle: CSSProperties = {
    width: '100%',
    height: '100%',
    overflow: 'auto'
};

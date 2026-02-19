import { useState } from 'react';
import { ConnectionStatus } from '../../../ui/ConnectionStatus';
import type { CSSProperties } from 'react';

interface ConnectionWidgetProps {
    connected: boolean;
    error: string | null;
    channelCount: number;
}

export function ConnectionWidget({ connected, error, channelCount }: ConnectionWidgetProps) {
    const [showTopics, setShowTopics] = useState(false);

    return (
        <div style={containerStyle}>
            <ConnectionStatus
                connected={connected}
                error={error || undefined}
                channelCount={channelCount}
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

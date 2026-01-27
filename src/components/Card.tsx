import type { CSSProperties, ReactNode } from 'react';

interface CardProps {
    title: string;
    icon?: string;
    loading?: boolean;
    loadingMessage?: string;
    children?: ReactNode;
    style?: CSSProperties;
}

export function Card({
    title,
    icon,
    loading = false,
    loadingMessage = 'Waiting for data...',
    children,
    style
}: CardProps) {
    return (
        <div style={{ ...cardStyle, ...style }}>
            <h3 style={titleStyle}>
                {icon && <span style={{ marginRight: '8px' }}>{icon}</span>}
                {title}
            </h3>
            {loading ? (
                <p style={loadingStyle}>{loadingMessage}</p>
            ) : (
                <div style={contentStyle}>
                    {children}
                </div>
            )}
        </div>
    );
}

const cardStyle: CSSProperties = {
    backgroundColor: '#1e293b',
    padding: '15px',
    borderRadius: '5px',
    border: '1px solid #334155'
};

const titleStyle: CSSProperties = {
    margin: '0 0 12px 0',
    fontSize: '16px',
    fontWeight: '600',
    display: 'flex',
    alignItems: 'center'
};

const loadingStyle: CSSProperties = {
    color: '#94a3b8',
    fontSize: '14px',
    margin: 0
};

const contentStyle: CSSProperties = {
    fontSize: '14px'
};
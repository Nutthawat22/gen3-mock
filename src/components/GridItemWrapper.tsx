import type { CSSProperties, ReactNode } from 'react';
import { X } from 'lucide-react';

interface GridItemWrapperProps {
    children: ReactNode;
    onRemove: () => void;
}

export function GridItemWrapper({ children, onRemove, showControls = true }: GridItemWrapperProps & { showControls?: boolean }) {
    return (
        <div style={containerStyle}>
            {showControls && (
                <button
                    onClick={onRemove}
                    style={removeButtonStyle}
                    onMouseDown={(e) => e.stopPropagation()}
                    title="Remove component"
                >
                    <X size={14} />
                </button>
            )}
            <div style={contentStyle}>
                {children}
            </div>
        </div>
    );
}

const containerStyle: CSSProperties = {
    width: '100%',
    height: '100%',
    position: 'relative',
    display: 'flex',
    flexDirection: 'column'
};

const removeButtonStyle: CSSProperties = {
    position: 'absolute',
    top: '8px',
    right: '8px',
    zIndex: 10,
    background: 'rgba(239, 68, 68, 0.9)',
    border: 'none',
    borderRadius: '4px',
    color: 'white',
    cursor: 'pointer',
    padding: '4px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.7,
    transition: 'opacity 0.2s'
};

const contentStyle: CSSProperties = {
    flex: 1,
    overflow: 'hidden',
    width: '100%',
    height: '100%'
};

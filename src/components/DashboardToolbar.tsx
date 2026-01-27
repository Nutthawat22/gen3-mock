import { type CSSProperties } from 'react';
import { RotateCcw, Save } from 'lucide-react';

interface DashboardToolbarProps {
    onReset: () => void;
    onSave: () => void;
}

export function DashboardToolbar({ onReset, onSave }: DashboardToolbarProps) {
    return (
        <div style={toolbarStyle}>
            <div style={leftSectionStyle}>
                <h1 style={titleStyle}>🤖 Dashboard</h1>
                <span style={subtitleStyle}>Drag components from the sidebar to customize your layout</span>
            </div>

            <div style={buttonGroupStyle}>
                <button onClick={onSave} style={buttonStyle} title="Save layout">
                    <Save size={16} />
                    <span>Save</span>
                </button>
                <button onClick={onReset} style={buttonStyle} title="Reset to default">
                    <RotateCcw size={16} />
                    <span>Reset</span>
                </button>
            </div>
        </div>
    );
}

const toolbarStyle: CSSProperties = {
    position: 'sticky',
    top: 0,
    zIndex: 100,
    backgroundColor: 'var(--bg-secondary)',
    borderBottom: '1px solid var(--border-color)',
    padding: 'var(--spacing-md) var(--spacing-lg)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 'var(--spacing-md)',
    flexWrap: 'wrap'
};

const leftSectionStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px'
};

const titleStyle: CSSProperties = {
    fontSize: '20px',
    fontWeight: '600',
    margin: 0
};

const subtitleStyle: CSSProperties = {
    fontSize: '12px',
    color: 'var(--text-secondary)'
};

const buttonGroupStyle: CSSProperties = {
    display: 'flex',
    gap: 'var(--spacing-sm)'
};

const buttonStyle: CSSProperties = {
    backgroundColor: 'var(--bg-tertiary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-sm)',
    color: 'var(--text-primary)',
    cursor: 'pointer',
    padding: 'var(--spacing-sm) var(--spacing-md)',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-xs)',
    fontSize: '14px',
    fontWeight: '500',
    transition: 'all 0.2s'
};

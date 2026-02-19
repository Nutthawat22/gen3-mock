import { useState, type CSSProperties } from 'react';
import { COMPONENT_REGISTRY } from '../../../config/componentRegistry';
import { Plus, ChevronLeft, ChevronRight } from 'lucide-react';

interface ComponentLibraryProps {
    onAddComponent: (componentType: string, defaultSize: { w: number; h: number; minW?: number; minH?: number }) => void;
    isOpen: boolean;
    onToggle: () => void;
}

export function ComponentLibrary({ onAddComponent, isOpen, onToggle }: ComponentLibraryProps) {
    const [searchTerm, setSearchTerm] = useState('');

    const filteredComponents = COMPONENT_REGISTRY.filter(comp =>
        comp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        comp.description.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const categories = Array.from(new Set(COMPONENT_REGISTRY.map(c => c.category)));

    return (
        <>
            <div style={{ ...sidebarStyle, width: isOpen ? '280px' : '0px' }}>
                <div style={sidebarHeaderStyle}>
                    <h2 style={titleStyle}>Components</h2>
                </div>

                <div style={searchContainerStyle}>
                    <input
                        type="text"
                        placeholder="Search components..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        style={searchInputStyle}
                    />
                </div>

                <div style={componentsListStyle}>
                    {categories.map(category => {
                        const categoryComponents = filteredComponents.filter(c => c.category === category);
                        if (categoryComponents.length === 0) return null;

                        return (
                            <div key={category} style={categoryGroupStyle}>
                                <div style={categoryTitleStyle}>{category.toUpperCase()}</div>
                                {categoryComponents.map(comp => (
                                    <div key={comp.id} style={componentItemStyle}>
                                        <div style={componentInfoStyle}>
                                            <span style={componentIconStyle}>{comp.icon}</span>
                                            <div>
                                                <div style={componentNameStyle}>{comp.name}</div>
                                                <div style={componentDescStyle}>{comp.description}</div>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => onAddComponent(comp.id, comp.defaultSize)}
                                            style={addButtonStyle}
                                            title={`Add ${comp.name}`}
                                        >
                                            <Plus size={16} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        );
                    })}
                </div>
            </div>

            <button
                onClick={onToggle}
                style={{
                    ...toggleButtonStyle,
                    left: isOpen ? '344px' : '64px'
                }}
                title={isOpen ? 'Close sidebar' : 'Open sidebar'}
            >
                {isOpen ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}
            </button>
        </>
    );
}

const sidebarStyle: CSSProperties = {
    position: 'fixed',
    left: 64,
    top: 0,
    height: '100vh',
    backgroundColor: 'var(--bg-secondary)',
    borderRight: '1px solid var(--border-color)',
    transition: 'width 0.3s ease',
    overflow: 'hidden',
    zIndex: 1000,
    display: 'flex',
    flexDirection: 'column'
};

const sidebarHeaderStyle: CSSProperties = {
    padding: 'var(--spacing-lg)',
    borderBottom: '1px solid var(--border-color)'
};

const titleStyle: CSSProperties = {
    fontSize: '20px',
    fontWeight: '600',
    margin: 0
};

const searchContainerStyle: CSSProperties = {
    padding: 'var(--spacing-md)',
    borderBottom: '1px solid var(--border-color)'
};

const searchInputStyle: CSSProperties = {
    width: '100%',
    padding: 'var(--spacing-sm)',
    backgroundColor: 'var(--bg-primary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-sm)',
    color: 'var(--text-primary)',
    fontSize: '14px',
    outline: 'none'
};

const componentsListStyle: CSSProperties = {
    flex: 1,
    overflowY: 'auto',
    padding: 'var(--spacing-md)'
};

const categoryGroupStyle: CSSProperties = {
    marginBottom: 'var(--spacing-lg)'
};

const categoryTitleStyle: CSSProperties = {
    fontSize: '11px',
    fontWeight: '600',
    color: 'var(--text-secondary)',
    marginBottom: 'var(--spacing-sm)',
    letterSpacing: '0.5px'
};

const componentItemStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 'var(--spacing-sm)',
    marginBottom: 'var(--spacing-xs)',
    backgroundColor: 'var(--bg-primary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    transition: 'all 0.2s'
};

const componentInfoStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-sm)',
    flex: 1
};

const componentIconStyle: CSSProperties = {
    fontSize: '20px'
};

const componentNameStyle: CSSProperties = {
    fontSize: '13px',
    fontWeight: '500',
    marginBottom: '2px'
};

const componentDescStyle: CSSProperties = {
    fontSize: '11px',
    color: 'var(--text-secondary)'
};

const addButtonStyle: CSSProperties = {
    backgroundColor: 'var(--accent-blue)',
    border: 'none',
    borderRadius: 'var(--radius-sm)',
    color: 'white',
    cursor: 'pointer',
    padding: '6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'background-color 0.2s'
};

const toggleButtonStyle: CSSProperties = {
    position: 'fixed',
    top: '50%',
    transform: 'translateY(-50%)',
    zIndex: 999,
    backgroundColor: 'var(--bg-secondary)',
    border: '1px solid var(--border-color)',
    borderLeft: 'none',
    borderTopRightRadius: 'var(--radius-sm)',
    borderBottomRightRadius: 'var(--radius-sm)',
    color: 'var(--text-primary)',
    cursor: 'pointer',
    padding: 'var(--spacing-sm) 6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'left 0.3s ease'
};

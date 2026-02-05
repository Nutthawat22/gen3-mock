import { LayoutDashboard, Edit, Map as MapIcon, Settings, Navigation } from 'lucide-react';

import type { CSSProperties } from 'react';

export type Page = 'view' | 'edit' | 'map' | 'nav';


interface NavigationSidebarProps {
    activePage: Page;
    onNavigate: (page: Page) => void;
}

export function NavigationSidebar({ activePage, onNavigate }: NavigationSidebarProps) {
    return (
        <div style={sidebarStyle}>
            <div style={logoStyle}>
                AMR
            </div>

            <nav style={navStyle}>
                <NavItem
                    active={activePage === 'view'}
                    onClick={() => onNavigate('view')}
                    icon={<LayoutDashboard size={24} />}
                    label="Dashboard"
                />
                <NavItem
                    active={activePage === 'edit'}
                    onClick={() => onNavigate('edit')}
                    icon={<Edit size={24} />}
                    label="Edit Mode"
                />
                <NavItem
                    active={activePage === 'map'}
                    onClick={() => onNavigate('map')}
                    icon={<MapIcon size={24} />}
                    label="Map Custom"
                />
                <NavItem
                    active={activePage === 'nav'}
                    onClick={() => onNavigate('nav')}
                    icon={<Navigation size={24} />}

                    label="Nav Commands"
                />
            </nav>

            <div style={footerStyle}>
                <div style={iconButtonStyle}>
                    <Settings size={20} />
                </div>
            </div>
        </div>
    );
}

interface NavItemProps {
    active: boolean;
    onClick: () => void;
    icon: React.ReactNode;
    label: string;
}

function NavItem({ active, onClick, icon, label }: NavItemProps) {
    return (
        <button
            onClick={onClick}
            style={{
                ...navItemStyle,
                background: active ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
                color: active ? '#3b82f6' : '#9ca3af',
                borderRight: active ? '3px solid #3b82f6' : '3px solid transparent'
            }}
            title={label}
        >
            {icon}
        </button>
    );
}

const sidebarStyle: CSSProperties = {
    position: 'fixed',
    left: 0,
    top: 0,
    bottom: 0,
    width: '64px', // Narrow sidebar
    backgroundColor: '#111827', // Dark background
    borderRight: '1px solid #1f2937',
    display: 'flex',
    flexDirection: 'column',
    zIndex: 50,
    alignItems: 'center',
    paddingTop: '1rem',
    paddingBottom: '1rem'
};

const logoStyle: CSSProperties = {
    fontWeight: 'bold',
    color: '#3b82f6',
    marginBottom: '2rem',
    fontSize: '0.8rem'
};

const navStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    width: '100%',
    alignItems: 'center'
};

const navItemStyle: CSSProperties = {
    width: '100%',
    height: '50px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: 'none',
    cursor: 'pointer',
    transition: 'all 0.2s',
    padding: 0
};

const footerStyle: CSSProperties = {
    marginTop: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem'
};

const iconButtonStyle: CSSProperties = {
    width: '40px',
    height: '40px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#6b7280',
    cursor: 'pointer'
};

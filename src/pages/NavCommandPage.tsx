import React from 'react';
import { NavCommandProvider } from '../contexts/NavCommandContext';
import { NavToolbar } from '../components/navigation/NavToolbar';
import { NavMapDisplay } from '../components/navigation/NavMapDisplay';

export const NavCommandPage: React.FC = () => {
    return (
        <NavCommandProvider>
            <div className="flex h-screen w-full bg-gray-900 text-white overflow-hidden">
                <NavToolbar />
                <NavMapDisplay />
            </div>
        </NavCommandProvider>
    );
};

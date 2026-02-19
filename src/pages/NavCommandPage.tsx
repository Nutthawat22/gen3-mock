import React from 'react';
import { NavCommandProvider } from '../contexts/NavCommandContext';
import { NavToolbar } from '../components/features/navigation/NavToolbar';
import { NavMapDisplay } from '../components/features/navigation/NavMapDisplay';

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

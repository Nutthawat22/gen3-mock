import React, { createContext, useContext, type ReactNode } from 'react';
import { useNavCommands } from '../hooks/useNavCommands';

type NavCommandContextType = ReturnType<typeof useNavCommands>;

const NavCommandContext = createContext<NavCommandContextType | undefined>(undefined);

export const NavCommandProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const navCommandState = useNavCommands();

    return (
        <NavCommandContext.Provider value={navCommandState}>
            {children}
        </NavCommandContext.Provider>
    );
};

export const useNavCommandContext = () => {
    const context = useContext(NavCommandContext);
    if (context === undefined) {
        throw new Error('useNavCommandContext must be used within a NavCommandProvider');
    }
    return context;
};

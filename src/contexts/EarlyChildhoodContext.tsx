import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';

interface EarlyChildhoodContextType {
  isEarlyChildhoodMode: boolean;
  toggleMode: () => void;
  setMode: (enabled: boolean) => void;
}

const EarlyChildhoodContext = createContext<EarlyChildhoodContextType>({
  isEarlyChildhoodMode: false,
  toggleMode: () => {},
  setMode: () => {},
});

export function EarlyChildhoodProvider({ children }: { children: ReactNode }) {
  const [isEarlyChildhoodMode, setIsEarlyChildhoodMode] = useState(() => {
    return localStorage.getItem('scased-early-childhood-mode') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('scased-early-childhood-mode', String(isEarlyChildhoodMode));
  }, [isEarlyChildhoodMode]);

  const toggleMode = () => setIsEarlyChildhoodMode(prev => !prev);
  const setMode = (enabled: boolean) => setIsEarlyChildhoodMode(enabled);

  return (
    <EarlyChildhoodContext.Provider value={{ isEarlyChildhoodMode, toggleMode, setMode }}>
      {children}
    </EarlyChildhoodContext.Provider>
  );
}

export const useEarlyChildhood = () => useContext(EarlyChildhoodContext);

import React, { createContext, useContext, useState, useEffect } from 'react';
import { handleNudiKeydown, handleNudiPaste } from '../utils/kannadaTypingEngine';

const KannadaInputContext = createContext(null);

export const KannadaInputProvider = ({ children }) => {
  const [isNudiActive, setIsNudiActive] = useState(() => {
    const saved = localStorage.getItem('kavach_nudi_keyboard_enabled');
    return saved !== null ? saved === 'true' : true; // Default ON for station writers
  });

  const toggleNudi = () => {
    setIsNudiActive(prev => {
      const next = !prev;
      localStorage.setItem('kavach_nudi_keyboard_enabled', String(next));
      return next;
    });
  };

  // Global F12 and Ctrl+M hotkey listener
  useEffect(() => {
    const handleGlobalHotkey = (e) => {
      // F12 or Ctrl+M to toggle Nudi Kannada typing
      if (e.key === 'F12' || (e.ctrlKey && (e.key === 'm' || e.key === 'M'))) {
        e.preventDefault();
        toggleNudi();
      }
    };

    window.addEventListener('keydown', handleGlobalHotkey);
    return () => window.removeEventListener('keydown', handleGlobalHotkey);
  }, []);

  // Active Nudi typing and global ANSI paste interceptor
  useEffect(() => {
    // Paste listener always active globally so legacy Nudi Word ANSI is converted automatically
    const onPaste = (e) => handleNudiPaste(e);
    document.addEventListener('paste', onPaste, true);

    let onKeydown = null;
    if (isNudiActive) {
      onKeydown = (e) => handleNudiKeydown(e);
      document.addEventListener('keydown', onKeydown, true);
    }

    return () => {
      document.removeEventListener('paste', onPaste, true);
      if (onKeydown) {
        document.removeEventListener('keydown', onKeydown, true);
      }
    };
  }, [isNudiActive]);

  return (
    <KannadaInputContext.Provider value={{ isNudiActive, setIsNudiActive, toggleNudi }}>
      {children}
    </KannadaInputContext.Provider>
  );
};

export const useKannadaInput = () => {
  const context = useContext(KannadaInputContext);
  if (!context) {
    throw new Error('useKannadaInput must be used within a KannadaInputProvider');
  }
  return context;
};

import React, { createContext, useState, useContext, useEffect } from 'react';
import { en } from '../translations/en';
import { kn } from '../translations/kn';

const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
  const [language, setLanguage] = useState(() => {
    return localStorage.getItem('kavach_language') || 'en';
  });

  const translations = language === 'kn' ? kn : en;

  // Translation function that resolves nested paths like 'login.title'
  const t = (keyPath) => {
    const keys = keyPath.split('.');
    let value = translations;
    for (const key of keys) {
      if (value && value[key] !== undefined) {
        value = value[key];
      } else {
        return keyPath; // fallback to showing key path
      }
    }
    return value;
  };

  const switchLanguage = (lang) => {
    if (lang === 'en' || lang === 'kn') {
      setLanguage(lang);
      localStorage.setItem('kavach_language', lang);
    }
  };

  return (
    <LanguageContext.Provider value={{ language, switchLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

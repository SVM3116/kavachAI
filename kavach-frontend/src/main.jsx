import React from 'react';
import { createRoot } from 'react-dom/client';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import { ComplaintProvider } from './context/ComplaintContext';
import App from './App.jsx';
import './index.css';

// Mock window.print only in automation/webdriver to prevent headless browser hangs during testing
if (navigator.webdriver) {
  window.print = () => {
    console.log("[KSP Portal Sandbox] window.print() triggered and bypassed successfully.");
  };
}




createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <LanguageProvider>
      <AuthProvider>
        <ComplaintProvider>
          <App />
        </ComplaintProvider>
      </AuthProvider>
    </LanguageProvider>
  </React.StrictMode>
);

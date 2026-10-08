import React, { createContext, useState, useContext, useEffect } from 'react';
import axios from 'axios';
import { ROLE_PERMISSIONS } from '../utils/roleAccess';
import { API_BASE_URL } from '../config';

const AuthContext = createContext(null);

// Global Axios interceptor ensuring all frontend API calls carry Authorization Bearer token
axios.interceptors.request.use(
  (config) => {
    const activeToken = localStorage.getItem('kavach_token');
    if (activeToken && !config.headers['Authorization']) {
      config.headers['Authorization'] = `Bearer ${activeToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Restore session via stored user payload and JWT token
    const storedUser = localStorage.getItem('kavach_user');
    const storedToken = localStorage.getItem('kavach_token');
    
    if (storedUser && storedToken) {
      try {
        const parsed = JSON.parse(storedUser);
        setUser(parsed);
        setToken(storedToken);
      } catch (e) {
        localStorage.removeItem('kavach_user');
        localStorage.removeItem('kavach_token');
      }
    }
    setLoading(false);
  }, []);

  const login = async (kgid, password) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/auth/login`, {
        kgidNumber: kgid,
        password: password
      });
      if (response.data && response.data.status === "success") {
        const foundUser = response.data.user;
        const foundToken = response.data.token;
        setUser(foundUser);
        setToken(foundToken);
        localStorage.setItem('kavach_user', JSON.stringify(foundUser));
        localStorage.setItem('kavach_token', foundToken);
        return { success: true };
      }

    } catch (e) {
      console.error("Backend authentication error:", e);
      return { 
        success: false, 
        error: e.response?.data?.detail || "Authentication failed. Please check KGID number and password." 
      };
    }
    return { success: false, error: "Invalid credentials." };
  };

  const logout = async () => {
    const currentToken = token || localStorage.getItem('kavach_token');
    try {
      if (currentToken) {
        await axios.post(`${API_BASE_URL}/api/auth/logout`, {}, {
          headers: { Authorization: `Bearer ${currentToken}` },
          withCredentials: true
        });
      }
    } catch (e) {
      console.warn("Backend logout revocation notification:", e);
    } finally {
      setUser(null);
      setToken(null);
      localStorage.removeItem('kavach_user');
      localStorage.removeItem('kavach_token');
    }
  };

  const getPermissions = () => {
    if (!user) return null;
    return ROLE_PERMISSIONS[user.role] || null;
  };

  const hasPermission = (permissionKey) => {
    const permissions = getPermissions();
    if (!permissions) return false;
    return !!permissions[permissionKey];
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, getPermissions, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

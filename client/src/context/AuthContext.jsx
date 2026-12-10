import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [systemInfo, setSystemInfo] = useState({
    aiMode: 'simulated',
    categories: [],
    campusLocations: [],
  });

  const refreshSystemInfo = useCallback(async () => {
    try {
      const { data } = await api.get('/health');
      setSystemInfo(data);
    } catch {
      // Keep defaults if offline
    }
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    if (!localStorage.getItem('findit_token')) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const { data } = await api.get('/notifications');
      setUnreadNotifications(data.unreadCount || 0);
    } catch {
      // Ignore transient errors
    }
  }, []);

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem('findit_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      await refreshUnreadCount();
    } catch {
      localStorage.removeItem('findit_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    refreshSystemInfo();
    loadSession();
  }, [refreshSystemInfo, loadSession]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('findit_token', data.token);
    setUser(data.user);
    await refreshUnreadCount();
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('findit_token', data.token);
    setUser(data.user);
    setUnreadNotifications(0);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('findit_token');
    setUser(null);
    setUnreadNotifications(0);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        systemInfo,
        unreadNotifications,
        refreshUnreadCount,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

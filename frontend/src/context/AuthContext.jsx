import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import axiosClient from '../api/axiosClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem('tt_access_token');
    if (!token) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const res = await axiosClient.get('/auth/me/');
      setUser(res.data.user);
      setProfile(res.data.profile);
    } catch {
      localStorage.removeItem('tt_access_token');
      localStorage.removeItem('tt_refresh_token');
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const loginStudent = async (rollNumber, password) => {
    const res = await axiosClient.post('/auth/student/login/', {
      username: rollNumber,
      password,
    });
    localStorage.setItem('tt_access_token', res.data.access);
    localStorage.setItem('tt_refresh_token', res.data.refresh);
    setUser(res.data.user);
    setProfile(res.data.profile);
    return res.data;
  };

  const loginAdmin = async (username, password) => {
    const res = await axiosClient.post('/auth/admin/login/', {
      username,
      password,
    });
    localStorage.setItem('tt_access_token', res.data.access);
    localStorage.setItem('tt_refresh_token', res.data.refresh);
    setUser(res.data.user);
    setProfile(res.data.profile);
    return res.data;
  };

  const logout = async () => {
    const refresh = localStorage.getItem('tt_refresh_token');
    try {
      await axiosClient.post('/auth/logout/', { refresh });
    } catch {
      // ignore
    }
    localStorage.removeItem('tt_access_token');
    localStorage.removeItem('tt_refresh_token');
    setUser(null);
    setProfile(null);
  };

  const refreshProfile = async () => {
    const res = await axiosClient.get('/auth/me/');
    setUser(res.data.user);
    setProfile(res.data.profile);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        loginStudent,
        loginAdmin,
        logout,
        refreshProfile,
        setUser,
        setProfile,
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

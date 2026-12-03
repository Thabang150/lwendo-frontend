import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getSession,
  login as loginRequest,
  logout as logoutRequest,
} from '../services/authService.js';
import { setCsrfToken } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [staff, setStaff] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refreshSession = useCallback(async () => {
    setLoading(true);
    try {
      const session = await getSession();
      setCsrfToken(session.csrfToken);
      setStaff(session.authenticated ? session.staff : null);
      setError('');
      return session;
    } catch (requestError) {
      setCsrfToken(null);
      setStaff(null);
      setError(requestError.message);
      throw requestError;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getSession()
      .then((session) => {
        if (!active) return;
        setCsrfToken(session.csrfToken);
        setStaff(session.authenticated ? session.staff : null);
        setError('');
      })
      .catch((requestError) => {
        if (!active) return;
        setCsrfToken(null);
        setStaff(null);
        setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const result = await loginRequest(credentials);
    setCsrfToken(result.csrfToken);
    setStaff(result.staff);
    setError('');
    return result.staff;
  }, []);

  const logout = useCallback(async () => {
    await logoutRequest();
    setCsrfToken(null);
    setStaff(null);
    await refreshSession();
  }, [refreshSession]);

  const hasPermission = useCallback(
    (permission) => Boolean(staff?.permissions?.includes(permission)),
    [staff],
  );

  const value = useMemo(() => ({
    staff,
    loading,
    error,
    hasPermission,
    login,
    logout,
    refreshSession,
  }), [staff, loading, error, hasPermission, login, logout, refreshSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

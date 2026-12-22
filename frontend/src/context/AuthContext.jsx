import { useCallback, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../api/client';
import { AuthContext } from './useAuth';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(null);
  const [verifiedToken, setVerifiedToken] = useState('');

  const clearSession = useCallback(() => {
    setStoredToken('');
    setToken('');
    setUser(null);
    setVerifiedToken('');
  }, []);

  useEffect(() => {
    window.addEventListener('yatrabuddy:unauthorized', clearSession);
    return () => window.removeEventListener('yatrabuddy:unauthorized', clearSession);
  }, [clearSession]);

  useEffect(() => {
    if (!token || verifiedToken === token) {
      return undefined;
    }

    let active = true;
    apiRequest('/api/auth/me')
      .then((data) => {
        if (active) {
          setUser(data.user);
          setVerifiedToken(token);
        }
      })
      .catch(() => {
        if (active) clearSession();
      });

    return () => {
      active = false;
    };
  }, [token, verifiedToken, clearSession]);

  const login = useCallback(async ({ email, password }) => {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    });
    setStoredToken(data.token);
    setUser(data.user);
    setVerifiedToken(data.token);
    setToken(data.token);
    return data.user;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name, email, password },
      auth: false,
    });
    setStoredToken(data.token);
    setUser(data.user);
    setVerifiedToken(data.token);
    setToken(data.token);
    return data.user;
  }, []);

  const loading = Boolean(token) && verifiedToken !== token;

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout: clearSession }}>
      {children}
    </AuthContext.Provider>
  );
}
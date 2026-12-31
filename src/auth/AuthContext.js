import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);

  useEffect(() => {
    if (!session) return;
    const timer = setTimeout(() => {
      setSession(current => current === session ? null : current);
    }, Math.max(0, session.expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [session]);

  useEffect(() => {
    if (!session) return;
    const interceptor = api.interceptors.response.use(undefined, error => {
      if (error.response?.status === 401 && error.config?.headers?.Authorization === `Bearer ${session.token}`) {
        setSession(current => current === session ? null : current);
      }
      return Promise.reject(error);
    });
    return () => api.interceptors.response.eject(interceptor);
  }, [session]);

  async function login(email, password) {
    const { data } = await api.post('/auth/login', { email, password });
    setSession({ user: data.user, token: data.token, expiresAt: Date.now() + data.expiresIn * 1000 });
  }

  async function logout() {
    try {
      await api.post('/auth/logout', null, { headers: { Authorization: `Bearer ${session.token}` } });
    } catch (error) {
      if (error.response?.status !== 401) throw error;
    }
    setSession(current => current === session ? null : current);
  }

  return (
    <AuthContext.Provider value={{ user: session?.user, token: session?.token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api/index.js';

const IDLE_MS = 15 * 60 * 1000; // FR-AUTH-003: end an inactive session
const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    api.me().then(setUser, () => setUser(null)).finally(() => setBooting(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const u = await api.login(email, password);
    setNotice('');
    setUser(u);
    return u;
  }, []);
  const logout = useCallback(async (message = '') => {
    try { await api.logout(); } catch { /* already signed out */ }
    setUser(null);
    setNotice(typeof message === 'string' ? message : '');
  }, []);

  useEffect(() => {
    const onExpired = () => logout('Your session has ended. Please sign in again.');
    window.addEventListener('copc:unauthorized', onExpired);
    return () => window.removeEventListener('copc:unauthorized', onExpired);
  }, [logout]);

  useEffect(() => {
    if (!user) return undefined;
    let t;
    const reset = () => {
      clearTimeout(t);
      t = setTimeout(() => logout('You were signed out after 15 minutes without activity.'), IDLE_MS);
    };
    const events = ['click', 'keydown', 'mousemove', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => { clearTimeout(t); events.forEach((e) => window.removeEventListener(e, reset)); };
  }, [user, logout]);

  return <Ctx.Provider value={{ user, booting, notice, login, logout }}>{children}</Ctx.Provider>;
}

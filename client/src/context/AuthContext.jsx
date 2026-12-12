import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from '../lib/api.js';

const AuthContext = createContext(null);

/**
 * Holds the logged-in user. The JWT lives in localStorage so the session survives a refresh;
 * on load we call GET /api/auth/me to turn the token back into a user (or drop it if it expired).
 * status: 'loading' | 'authed' | 'guest'
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (tokenStore.get() ? 'loading' : 'guest'));
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    if (!tokenStore.get()) return undefined;
    const controller = new AbortController();
    api('/auth/me', { signal: controller.signal })
      .then(({ user: u }) => { setUser(u); setStatus('authed'); })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        // A 401 means the token is invalid/expired; a network error keeps the token for next time.
        if (err.status === 401) tokenStore.clear();
        setUser(null);
        setStatus('guest');
      });
    return () => controller.abort();
  }, []);

  // Any API call that gets a 401 with our token fires this event (see lib/api.js).
  useEffect(() => {
    function onExpired() {
      tokenStore.clear();
      setUser(null);
      setStatus('guest');
      setExpired(true);
    }
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  const finishAuth = useCallback(({ token, user: u }) => {
    tokenStore.set(token);
    setUser(u);
    setStatus('authed');
    setExpired(false);
    return u;
  }, []);

  const login = useCallback(
    async (email, password) => finishAuth(await api('/auth/login', { method: 'POST', body: { email, password }, auth: false })),
    [finishAuth],
  );

  const signup = useCallback(
    async (name, email, password) => finishAuth(await api('/auth/signup', { method: 'POST', body: { name, email, password }, auth: false })),
    [finishAuth],
  );

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setStatus('guest');
  }, []);

  const value = useMemo(
    () => ({ user, status, expired, clearExpired: () => setExpired(false), login, signup, logout }),
    [user, status, expired, login, signup, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

import { createContext, useContext, useEffect, useState } from 'react';
import { api, auth as tokenStore } from '../api/client';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Skip the /auth/me round-trip when we have no token at all — saves
    // a request on every cold landing-page visit.
    if (!tokenStore.getToken()) {
      setLoading(false);
      return;
    }
    api.me()
      .then(r => setUser(r.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const r = await api.login({ email, password });
    if (r.token) tokenStore.setToken(r.token);
    setUser(r.user);
    return r.user;
  };

  // Called by the signup page and the EPS finalize flow.
  const adoptSession = ({ user, token }) => {
    if (token) tokenStore.setToken(token);
    if (user) setUser(user);
  };

  const logout = async () => {
    try { await api.logout(); } catch {}
    tokenStore.clearToken();
    setUser(null);
  };

  return (
    <AuthCtx.Provider value={{ user, setUser, login, logout, loading, adoptSession }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);

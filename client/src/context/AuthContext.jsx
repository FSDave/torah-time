import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';

const AuthContext = createContext(null);

const GUEST_KEY = 'tt_guest_settings';
export const DEFAULT_SETTINGS = {
  dailyGoalMinutes: 10,
  displayMode: 'both',
  fontScale: 1,
  theme: 'system',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  defaultTime: '5m',
};

function loadGuestSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(GUEST_KEY) || '{}') };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Applies theme + reading size to <html> so CSS tokens pick them up. */
function applyAppearance(settings) {
  const root = document.documentElement;
  if (settings.theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', settings.theme);
  root.style.setProperty('--reading-scale', String(settings.fontScale));
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState(loadGuestSettings);
  const [loading, setLoading] = useState(true);

  // Restore the session from the httpOnly cookie on first load
  useEffect(() => {
    api.get('/auth/session')
      .then(({ user, settings }) => { if (user) { setUser(user); setSettings(settings); } })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => applyAppearance(settings), [settings]);

  const login = useCallback(async (email, password) => {
    const data = await api.post('/auth/login', { email, password });
    setUser(data.user);
    setSettings(data.settings);
    return data.user;
  }, []);

  const register = useCallback(async ({ email, password, displayName }) => {
    const data = await api.post('/auth/register', { email, password, displayName, timezone: DEFAULT_SETTINGS.timezone });
    setUser(data.user);
    setSettings(data.settings);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {});
    setUser(null);
    setSettings(loadGuestSettings());
  }, []);

  /** Optimistically updates settings; persists to the server (users) or localStorage (guests). */
  const updateSettings = useCallback(async patch => {
    const prev = settings;
    const next = { ...settings, ...patch };
    setSettings(next);
    if (!user) {
      try { localStorage.setItem(GUEST_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
      return next;
    }
    try {
      const { settings: saved } = await api.patch('/users/me/settings', patch);
      setSettings(saved);
      return saved;
    } catch (err) {
      setSettings(prev);
      throw err;
    }
  }, [settings, user]);

  const value = useMemo(() => ({
    user, settings, loading, login, register, logout, updateSettings, setUser,
    isAdmin: user?.role === 'admin',
  }), [user, settings, loading, login, register, logout, updateSettings]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

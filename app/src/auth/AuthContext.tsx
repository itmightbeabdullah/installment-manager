import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  SESSION_EXPIRED_EVENT,
  clearLocalData,
  createFirstAdmin,
  getSession,
  hasUsers,
  login as apiLogin,
  loginUsers,
  pullAll,
  saveSession,
  serverLogout,
  startSyncLoop,
  updateUser,
} from '../api/client';
import type { Session, User } from '../api/types';
import { MIN_PIN_LENGTH } from '../config';

export interface LoginResult {
  ok: boolean;
  /** Server says the credential is legacy: a new 6+ digit PIN is required. */
  mustChangePin?: boolean;
  triesLeft?: number;
  /** Server says the account is locked after too many wrong PINs. */
  locked?: boolean;
  /** Seconds until the lock expires (only when locked). */
  retryAfterSec?: number;
  error?: string;
}

interface AuthCtx {
  user: User | null;
  token: string | null;
  /** Non-null while a legacy login is waiting for a new PIN. */
  mustChangePin: boolean;
  isAuthed: boolean;
  login: (name: string, pin: string) => Promise<LoginResult>;
  setNewPin: (newPin: string) => Promise<{ ok: boolean; error?: string }>;
  createAdmin: (name: string, pin: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
  /** True when the Users tab is empty (first-run admin setup). */
  checkHasUsers: () => Promise<boolean | null>;
  fetchLoginUsers: () => Promise<User[]>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(() => getSession());
  const [mustChangePin, setMustChangePin] = useState(false);

  const user = session?.user ?? null;

  const logout = useCallback(async () => {
    // Best-effort server logout, then CLEAR all local data and go to login.
    try {
      await serverLogout();
    } catch {
      /* offline — local clear still happens below */
    }
    clearLocalData();
    setSession(null);
    setMustChangePin(false);
    navigate('/login', { replace: true });
  }, [navigate]);

  // The bridge rejected our token (expired / logged out elsewhere).
  useEffect(() => {
    const onExpired = () => {
      clearLocalData();
      setSession(null);
      setMustChangePin(false);
      navigate('/login', { replace: true });
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [navigate]);

  // Pull sync starts once, on first authenticated session.
  useEffect(() => {
    if (session) {
      startSyncLoop();
      void pullAll();
    }
  }, [session]);

  const login = useCallback(async (name: string, pin: string): Promise<LoginResult> => {
    const res = await apiLogin(name, pin);
    if (res && res.ok && res.user && res.token) {
      const s: Session = { user: res.user, token: res.token };
      saveSession(s);
      setSession(s);
      if (res.mustChangePin) {
        // Legacy credential: keep the session (the token is needed to call
        // updateUser) but block entry until a new PIN is set.
        setMustChangePin(true);
        return { ok: true, mustChangePin: true };
      }
      setMustChangePin(false);
      return { ok: true };
    }
    return {
      ok: false,
      triesLeft: typeof res.triesLeft === 'number' ? res.triesLeft : undefined,
      locked: res.error === 'locked',
      retryAfterSec: typeof res.retryAfterSec === 'number' ? res.retryAfterSec : undefined,
      error: res.error,
    };
  }, []);

  const setNewPin = useCallback(async (newPin: string): Promise<{ ok: boolean; error?: string }> => {
    if (!session) return { ok: false, error: 'no-session' };
    if (!/^\d{6,}$/.test(newPin)) return { ok: false, error: 'pin-too-short' };
    const res = await updateUser({ id: session.user.id, pin: newPin });
    if (res && res.ok) {
      setMustChangePin(false);
      return { ok: true };
    }
    return { ok: false, error: res.error || 'update-failed' };
  }, [session]);

  const createAdmin = useCallback(async (name: string, pin: string): Promise<LoginResult> => {
    if (!/^\d{6,}$/.test(pin)) return { ok: false, error: 'pin-too-short' };
    const res = await createFirstAdmin(name, pin);
    if (res && res.ok && res.user && res.token) {
      const s: Session = { user: res.user, token: res.token };
      saveSession(s);
      setSession(s);
      setMustChangePin(false);
      return { ok: true };
    }
    return { ok: false, error: res.error };
  }, []);

  const checkHasUsers = useCallback(async (): Promise<boolean | null> => {
    const res = await hasUsers();
    if (!res || !res.ok) return null;
    return !!res.hasUsers;
  }, []);

  const fetchLoginUsers = useCallback(async (): Promise<User[]> => {
    const res = await loginUsers();
    return (res && res.ok && Array.isArray(res.users) ? res.users : []) as User[];
  }, []);

  const value = useMemo<AuthCtx>(
    () => ({
      user,
      token: session?.token ?? null,
      mustChangePin,
      isAuthed: !!session && !mustChangePin,
      login,
      setNewPin,
      createAdmin,
      logout,
      checkHasUsers,
      fetchLoginUsers,
    }),
    [user, session, mustChangePin, login, setNewPin, createAdmin, logout, checkHasUsers, fetchLoginUsers],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export { MIN_PIN_LENGTH };

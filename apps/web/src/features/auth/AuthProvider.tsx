import type { AuthSession, AuthUser } from '@landsadda/shared-types';
import type { LoginInput, RegisterInput } from '@landsadda/validation';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { setUnauthorizedHandler } from '../../lib/api-client';
import { authApi } from './api';
import { clearTokens, loadTokens, saveTokens } from './session';

export type AuthStatus = 'loading' | 'authenticated' | 'guest';

interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  login: (input: LoginInput) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function hasStoredSession(): boolean {
  return typeof window !== 'undefined' && loadTokens() !== null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>(() =>
    hasStoredSession() ? 'loading' : 'guest',
  );
  const refreshInFlight = useRef<Promise<boolean> | null>(null);

  const applySession = useCallback(
    (session: AuthSession) => {
      saveTokens(session.tokens);
      setUser(session.user);
      setStatus('authenticated');
    },
    [],
  );

  const clearSession = useCallback(() => {
    clearTokens();
    setUser(null);
    setStatus('guest');
  }, []);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    if (refreshInFlight.current) return refreshInFlight.current;

    const run = (async () => {
      const tokens = loadTokens();
      if (!tokens) return false;

      try {
        const session = await authApi.refresh(tokens.refreshToken);
        applySession(session);
        return true;
      } catch {
        clearSession();
        return false;
      }
    })();

    refreshInFlight.current = run;
    try {
      return await run;
    } finally {
      refreshInFlight.current = null;
    }
  }, [applySession, clearSession]);

  const refreshUser = useCallback(async () => {
    if (!loadTokens()) {
      clearSession();
      return;
    }

    try {
      const profile = await authApi.me();
      setUser(profile);
      setStatus('authenticated');
    } catch {
      clearSession();
    }
  }, [clearSession]);

  useEffect(() => {
    setUnauthorizedHandler(() => refreshSession());
    return () => setUnauthorizedHandler(null);
  }, [refreshSession]);

  useEffect(() => {
    if (!hasStoredSession()) return;

    let active = true;

    void (async () => {
      try {
        const profile = await authApi.me();
        if (!active) return;
        setUser(profile);
        setStatus('authenticated');
      } catch {
        const refreshed = await refreshSession();
        if (!active) return;
        if (!refreshed) clearSession();
      }
    })();

    return () => {
      active = false;
    };
  }, [clearSession, refreshSession]);

  const login = useCallback(
    async (input: LoginInput): Promise<AuthUser> => {
      const session = await authApi.login(input);
      applySession(session);
      queryClient.clear();
      return session.user;
    },
    [applySession, queryClient],
  );

  const register = useCallback(
    async (input: RegisterInput): Promise<AuthUser> => {
      const session = await authApi.register(input);
      applySession(session);
      queryClient.clear();
      return session.user;
    },
    [applySession, queryClient],
  );

  const logout = useCallback(async (): Promise<void> => {
    const tokens = loadTokens();
    try {
      await authApi.logout(tokens?.refreshToken);
    } catch {
      // Clear the local session even when the API call fails.
    }
    clearSession();
    queryClient.clear();
  }, [clearSession, queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, register, logout, refreshUser }),
    [user, status, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return context;
}

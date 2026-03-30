import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { AuthSession, LoginPayload, RegisterPayload } from '@/types';
import {
  clearSession,
  getSession,
  isSessionExpired,
  login as loginRequest,
  register as registerRequest,
  setSession,
  validateServerToken
} from '@/services/authService';

interface AuthContextValue {
  session: AuthSession | null;
  isLoading: boolean;
  authError: string;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => void;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [session, setSessionState] = useState<AuthSession | null>(() => getSession());
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let active = true;
    const bootstrapAuth = async () => {
      const current = getSession();
      if (!current) {
        if (active) setIsLoading(false);
        return;
      }

      if (isSessionExpired(current)) {
        clearSession();
        if (active) {
          setSessionState(null);
          setIsLoading(false);
        }
        return;
      }

      try {
        const validation = await validateServerToken(current.token);
        if (!validation.success || !validation.valid) {
          throw new Error(validation.message || 'Session is no longer valid.');
        }

        const refreshed = validation.expiresAtEpochMs
          ? { ...current, expiresAtEpochMs: Number(validation.expiresAtEpochMs) }
          : current;

        setSession(refreshed);
        if (active) {
          setSessionState(refreshed);
        }
      } catch {
        clearSession();
        if (active) {
          setSessionState(null);
          setAuthError('Session expired. Please log in again.');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void bootstrapAuth();

    return () => {
      active = false;
    };
  }, []);

  const login = async (payload: LoginPayload) => {
    setAuthError('');
    const newSession = await loginRequest(payload);
    setSessionState(newSession);
  };

  const register = async (payload: RegisterPayload) => {
    setAuthError('');
    const newSession = await registerRequest(payload);
    setSessionState(newSession);
  };

  const logout = () => {
    clearSession();
    setSessionState(null);
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isLoading,
      authError,
      login,
      register,
      logout,
      clearAuthError: () => setAuthError('')
    }),
    [authError, isLoading, session]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return context;
};

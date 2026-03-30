import { ensureUsersScriptUrl } from '@/config/env';
import type {
  AuthSession,
  AuthUser,
  LoginPayload,
  RegisterPayload,
  LoginResponse,
  TokenValidationResponse
} from '@/types';
import { ApiError, postJson } from './httpClient';

const SESSION_KEY = 'nama_log_session_v1';

let inMemorySession: AuthSession | null = null;

const getBrowserSessionStorage = (): Storage | null => {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

const isObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const coerceUser = (value: unknown): AuthUser | null => {
  if (!isObject(value)) return null;
  const username = typeof value.username === 'string' ? value.username.trim() : '';
  const userKeyHash = typeof value.userKeyHash === 'string' ? value.userKeyHash.trim() : '';
  if (!username || !userKeyHash) return null;
  return { username, userKeyHash };
};

const coerceSession = (value: unknown): AuthSession | null => {
  if (!isObject(value)) return null;
  const token = typeof value.token === 'string' ? value.token.trim() : '';
  const expiresAtEpochMs = Number(value.expiresAtEpochMs);
  const ttlSeconds = Number(value.ttlSeconds);
  const user = coerceUser(value.user);

  if (!token || !Number.isFinite(expiresAtEpochMs) || !Number.isFinite(ttlSeconds) || !user) {
    return null;
  }

  return { token, expiresAtEpochMs, ttlSeconds, user };
};

const saveSessionToStorage = (session: AuthSession, storage = getBrowserSessionStorage()): void => {
  if (!storage) return;
  storage.setItem(SESSION_KEY, JSON.stringify(session));
};

const clearSessionFromStorage = (storage = getBrowserSessionStorage()): void => {
  if (!storage) return;
  storage.removeItem(SESSION_KEY);
};

const mapAuthFailureMessage = (message: string | undefined, action: 'login' | 'register'): string => {
  const raw = (message || '').trim();
  if (!raw) {
    return action === 'register' ? 'Registration failed.' : 'Login failed.';
  }
  if (raw.includes('Provide username or userKeyHash')) {
    return 'Users API is misconfigured: create/login request reached the getUser route. Verify VITE_USERS_SCRIPT_URL points to the Users.gs /exec deployment.';
  }
  if (raw.includes('Missing script property: USERS_SPREADSHEET_ID')) {
    return 'Users Apps Script is missing USERS_SPREADSHEET_ID. Set required Script Properties in the Users.gs deployment.';
  }
  if (raw.includes('Endpoint returned HTML instead of JSON')) {
    return 'Users API returned HTML, not JSON. Stop all running Vite dev servers, restart one server on localhost:6001, and verify VITE_USERS_SCRIPT_URL is a deployed Users.gs /exec URL.';
  }
  return raw;
};

export const isSessionExpired = (session: AuthSession, now = Date.now()): boolean => {
  return session.expiresAtEpochMs <= now;
};

export const getSession = (storage = getBrowserSessionStorage()): AuthSession | null => {
  if (inMemorySession) {
    return inMemorySession;
  }

  if (!storage) return null;
  const raw = storage.getItem(SESSION_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as unknown;
    const session = coerceSession(parsed);
    if (!session) {
      clearSessionFromStorage(storage);
      return null;
    }
    inMemorySession = session;
    return session;
  } catch {
    clearSessionFromStorage(storage);
    return null;
  }
};

export const setSession = (session: AuthSession, storage = getBrowserSessionStorage()): void => {
  inMemorySession = session;
  saveSessionToStorage(session, storage);
};

export const clearSession = (storage = getBrowserSessionStorage()): void => {
  inMemorySession = null;
  clearSessionFromStorage(storage);
};

export const login = async (payload: LoginPayload): Promise<AuthSession> => {
  const url = ensureUsersScriptUrl();
  const response = await postJson<LoginResponse>(url, {
    action: 'login',
    username: payload.username,
    password: payload.password
  });

  const user = coerceUser(response.user);
  if (!response.success || !response.token || !response.expiresAtEpochMs || !response.ttlSeconds || !user) {
    throw new Error(mapAuthFailureMessage(response.message, 'login'));
  }

  const session: AuthSession = {
    token: response.token,
    expiresAtEpochMs: Number(response.expiresAtEpochMs),
    ttlSeconds: Number(response.ttlSeconds),
    user
  };

  setSession(session);
  return session;
};

export const register = async (payload: RegisterPayload): Promise<AuthSession> => {
  const url = ensureUsersScriptUrl();
  const response = await postJson<LoginResponse>(url, {
    action: 'register',
    username: payload.username,
    password: payload.password
  });

  const user = coerceUser(response.user);
  if (!response.success || !response.token || !response.expiresAtEpochMs || !response.ttlSeconds || !user) {
    throw new Error(mapAuthFailureMessage(response.message, 'register'));
  }

  const session: AuthSession = {
    token: response.token,
    expiresAtEpochMs: Number(response.expiresAtEpochMs),
    ttlSeconds: Number(response.ttlSeconds),
    user
  };

  setSession(session);
  return session;
};

export const validateServerToken = async (token: string): Promise<TokenValidationResponse> => {
  const url = ensureUsersScriptUrl();
  return postJson<TokenValidationResponse>(url, {
    action: 'validateToken',
    token
  });
};

export const assertValidSession = (): AuthSession => {
  const session = getSession();
  if (!session) {
    throw new ApiError('Please log in again.', 401);
  }
  if (isSessionExpired(session)) {
    clearSession();
    throw new ApiError('Session expired. Please log in again.', 401);
  }
  return session;
};

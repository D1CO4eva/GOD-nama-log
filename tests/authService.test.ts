import { describe, expect, it } from 'vitest';
import {
  clearSession,
  getSession,
  isSessionExpired,
  setSession
} from '../src/services/authService';
import type { AuthSession } from '../src/types';

class MemoryStorage implements Storage {
  private data = new Map<string, string>();

  get length(): number {
    return this.data.size;
  }

  clear(): void {
    this.data.clear();
  }

  getItem(key: string): string | null {
    return this.data.has(key) ? this.data.get(key)! : null;
  }

  key(index: number): string | null {
    return Array.from(this.data.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
}

const makeSession = (expiresAtEpochMs: number): AuthSession => ({
  token: 'token-123',
  expiresAtEpochMs,
  ttlSeconds: 3600,
  user: {
    username: 'tester',
    userKeyHash: 'abc123'
  }
});

describe('authService session helpers', () => {
  it('stores and retrieves session through provided storage', () => {
    const storage = new MemoryStorage();
    const session = makeSession(Date.now() + 3600000);

    setSession(session, storage);
    const hydrated = getSession(storage);

    expect(hydrated?.token).toBe(session.token);
    expect(hydrated?.user.username).toBe('tester');

    clearSession(storage);
    expect(getSession(storage)).toBeNull();
  });

  it('detects expiry correctly', () => {
    expect(isSessionExpired(makeSession(Date.now() - 1000), Date.now())).toBe(true);
    expect(isSessionExpired(makeSession(Date.now() + 1000), Date.now())).toBe(false);
  });
});

import type { AuthTokens } from '@landsadda/shared-types';

const STORAGE_KEY = 'landsadda.auth.tokens.v1';

let memoryTokens: AuthTokens | null = null;

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function isAuthTokens(value: unknown): value is AuthTokens {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<AuthTokens>;
  return typeof candidate.accessToken === 'string' && typeof candidate.refreshToken === 'string';
}

/** Reads the stored session tokens. Outside the browser this always returns null. */
export function loadTokens(): AuthTokens | null {
  if (typeof window === 'undefined') {
    return null;
  }

  if (canUseStorage()) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return memoryTokens;
      const parsed: unknown = JSON.parse(raw);
      return isAuthTokens(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  return memoryTokens;
}

export function saveTokens(tokens: AuthTokens): void {
  memoryTokens = tokens;

  if (canUseStorage()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
    } catch {
      // Storage can be unavailable in private browsing. The in-memory copy still works.
    }
  }
}

export function clearTokens(): void {
  memoryTokens = null;

  if (canUseStorage()) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  }
}

export function getAccessToken(): string | null {
  return loadTokens()?.accessToken ?? null;
}

import { useCallback, useState } from 'react';
import { isValidAdminRole, normalizeAllowedTabs } from '../lib/rbac';
import type { AdminSession } from '../types';

const SESSION_KEY = 'ktit:admin-crm:session:v2';

function readStoredSession(): AdminSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AdminSession>;
    if (
      !parsed?.token ||
      !parsed.username ||
      !parsed.expiresAt ||
      Date.now() >= parsed.expiresAt ||
      !isValidAdminRole(parsed.role) ||
      !Array.isArray(parsed.allowedTabs)
    ) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    return {
      token: parsed.token,
      username: parsed.username.trim().toLowerCase(),
      displayName: (parsed.displayName || parsed.username).trim(),
      role: parsed.role,
      allowedTabs: normalizeAllowedTabs(parsed.role, parsed.allowedTabs),
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

export function useAdminSession() {
  const [session, setSession] = useState<AdminSession | null>(readStoredSession);

  const saveSession = useCallback((next: AdminSession) => {
    setSession(next);
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const clearSession = useCallback(() => {
    setSession(null);
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  return { session, saveSession, clearSession };
}

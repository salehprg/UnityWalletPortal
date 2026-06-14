import {
  createPortalError,
  PortalErrorCode,
} from "@/lib/errors";
import { portalStore } from "@/lib/store";
import type { WalletSession } from "@/types/wallet";

const SESSION_STORAGE_KEY = "neuroverse-wallet-portal-session";

export type SessionReconnectFn = () => Promise<void>;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function getStoredSession(): WalletSession | null {
  if (!isBrowser()) {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);

    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as WalletSession;

    if (
      typeof parsed.address !== "string" ||
      typeof parsed.chainId !== "number" ||
      (parsed.adapter !== "abstract" && parsed.adapter !== "reown") ||
      typeof parsed.updatedAt !== "number"
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function persistSession(session: WalletSession): void {
  if (!isBrowser()) {
    return;
  }

  const payload: WalletSession = {
    ...session,
    updatedAt: Date.now(),
  };

  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
  portalStore.setSession(payload);
}

export function clearStoredSession(): void {
  if (!isBrowser()) {
    return;
  }

  window.localStorage.removeItem(SESSION_STORAGE_KEY);
  portalStore.setSession(null);
}

export function hydrateSessionFromStorage(): WalletSession | null {
  const session = getStoredSession();

  if (session) {
    portalStore.setSession(session);
  }

  return session;
}

export async function restoreSession(
  reconnect: SessionReconnectFn,
): Promise<WalletSession | null> {
  const stored = hydrateSessionFromStorage();

  if (!stored) {
    return null;
  }

  portalStore.setLoading("restoreSession", true);
  portalStore.clearError();

  try {
    await reconnect();
    persistSession(stored);
    return stored;
  } catch (error) {
    const portalError = createPortalError(
      PortalErrorCode.SessionRestoreFailed,
      "Failed to restore the previous wallet session.",
      error,
    );
    portalStore.setError(portalError);
    clearStoredSession();
    return null;
  } finally {
    portalStore.setLoading("restoreSession", false);
  }
}

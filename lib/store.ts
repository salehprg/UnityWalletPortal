"use client";

import { useSyncExternalStore } from "react";
import type { PortalError } from "@/lib/errors";
import type { WalletSession } from "@/types/wallet";

export type LoadingKey =
  | "connect"
  | "disconnect"
  | "signMessage"
  | "sendTransaction"
  | "readContract"
  | "switchChain"
  | "getWalletInfo"
  | "getTokenBalances"
  | "restoreSession";

export interface PortalStoreState {
  loading: Partial<Record<LoadingKey, boolean>>;
  lastError: PortalError | null;
  session: WalletSession | null;
}

type PortalStoreListener = () => void;

const initialState: PortalStoreState = {
  loading: {},
  lastError: null,
  session: null,
};

let state: PortalStoreState = initialState;
const listeners = new Set<PortalStoreListener>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function setState(partial: Partial<PortalStoreState>): void {
  state = {
    ...state,
    ...partial,
  };
  emit();
}

export const portalStore = {
  getState(): PortalStoreState {
    return state;
  },

  subscribe(listener: PortalStoreListener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  setLoading(key: LoadingKey, isLoading: boolean): void {
    setState({
      loading: {
        ...state.loading,
        [key]: isLoading,
      },
    });
  },

  clearLoading(key?: LoadingKey): void {
    if (!key) {
      setState({ loading: {} });
      return;
    }

    const nextLoading = { ...state.loading };
    delete nextLoading[key];
    setState({ loading: nextLoading });
  },

  isLoading(key?: LoadingKey): boolean {
    if (!key) {
      return Object.values(state.loading).some(Boolean);
    }

    return Boolean(state.loading[key]);
  },

  setError(error: PortalError | null): void {
    setState({ lastError: error });
  },

  clearError(): void {
    setState({ lastError: null });
  },

  setSession(session: WalletSession | null): void {
    setState({ session });
  },

  reset(): void {
    state = initialState;
    emit();
  },
};

export function usePortalStore(): PortalStoreState {
  return useSyncExternalStore(
    portalStore.subscribe,
    portalStore.getState,
    portalStore.getState,
  );
}

export function usePortalLoading(key?: LoadingKey): boolean {
  return useSyncExternalStore(
    portalStore.subscribe,
    () => portalStore.isLoading(key),
    () => portalStore.isLoading(key),
  );
}

export function usePortalError(): PortalError | null {
  return useSyncExternalStore(
    portalStore.subscribe,
    () => portalStore.getState().lastError,
    () => portalStore.getState().lastError,
  );
}

export function usePortalSession(): WalletSession | null {
  return useSyncExternalStore(
    portalStore.subscribe,
    () => portalStore.getState().session,
    () => portalStore.getState().session,
  );
}

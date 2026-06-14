import type { BridgeEventDetail } from "@/portal-bundle/types";
import { emitError } from "./utility";

export type BridgeSideEffect =
  | { type: "signed"; value: string }
  | { type: "connected"; address: string }
  | { type: "disconnected" };

export function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function resolveSuccess<T>(
  detail: BridgeEventDetail<unknown, T>,
  value: T,
  sideEffect?: BridgeSideEffect,
): void {
  if (sideEffect?.type === "signed") {
    window.WalletPortal.onSigned?.(sideEffect.value);
  } else if (sideEffect?.type === "connected") {
    window.WalletPortal.onConnected?.(sideEffect.address);
  } else if (sideEffect?.type === "disconnected") {
    window.WalletPortal.onDisconnected?.();
  }

  detail.resolve?.(value);
}

export function resolveWithError<T extends { rejected?: boolean; error?: string }>(
  detail: BridgeEventDetail<unknown, T>,
  error: unknown,
  fallback: Omit<T, "rejected" | "error">,
  defaultMessage: string,
): void {
  emitError(error);
  detail.resolve?.({
    ...fallback,
    rejected: true,
    error: getErrorMessage(error, defaultMessage),
  } as T);
}

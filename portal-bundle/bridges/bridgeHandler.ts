import type { BridgeEventDetail } from "@/portal-bundle/types";
import type { TransactionResponse } from "@/types/wallet";
import { emitError, emitSendTransactionResult } from "./utility";

export type BridgeSideEffect =
  | { type: "signed"; value: string }
  | { type: "connected"; address: string }
  | { type: "disconnected" }
  | { type: "sendTransactionResult"; value?: TransactionResponse };

function normalizeSideEffects(
  sideEffects?: BridgeSideEffect | BridgeSideEffect[],
): BridgeSideEffect[] {
  if (!sideEffects) {
    return [];
  }

  return Array.isArray(sideEffects) ? sideEffects : [sideEffects];
}

function applySideEffects(
  effects: BridgeSideEffect[],
  resolvedValue?: unknown,
): void {
  for (const effect of effects) {
    if (effect.type === "signed") {
      window.WalletPortal.onSigned?.(effect.value);
    } else if (effect.type === "connected") {
      window.WalletPortal.onConnected?.(effect.address);
    } else if (effect.type === "disconnected") {
      window.WalletPortal.onDisconnected?.();
    } else if (effect.type === "sendTransactionResult") {
      emitSendTransactionResult(
        effect.value ?? (resolvedValue as TransactionResponse),
      );
    }
  }
}

export function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function resolveSuccess<T>(
  detail: BridgeEventDetail<unknown, T>,
  value: T,
  sideEffects?: BridgeSideEffect | BridgeSideEffect[],
): void {
  applySideEffects(normalizeSideEffects(sideEffects), value);
  detail.resolve?.(value);
}

export function resolveWithError<T extends { rejected?: boolean; error?: string }>(
  detail: BridgeEventDetail<unknown, T>,
  error: unknown,
  fallback: Omit<T, "rejected" | "error">,
  defaultMessage: string,
  sideEffects?: BridgeSideEffect | BridgeSideEffect[],
): void {
  const result = {
    ...fallback,
    rejected: true,
    error: getErrorMessage(error, defaultMessage),
  } as T;

  applySideEffects(normalizeSideEffects(sideEffects), result);
  emitError(error);
  detail.resolve?.(result);
}

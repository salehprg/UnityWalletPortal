import type { BridgeErrorPayload } from "@/bridge/messageTypes";

export const PortalErrorCode = {
  ValidationError: "VALIDATION_ERROR",
  UnsupportedAction: "UNSUPPORTED_ACTION",
  UnsupportedChain: "UNSUPPORTED_CHAIN",
  WalletNotConnected: "WALLET_NOT_CONNECTED",
  ConnectionFailed: "CONNECTION_FAILED",
  DisconnectionFailed: "DISCONNECTION_FAILED",
  TransactionFailed: "TRANSACTION_FAILED",
  SignMessageFailed: "SIGN_MESSAGE_FAILED",
  ReadContractFailed: "READ_CONTRACT_FAILED",
  SwitchChainFailed: "SWITCH_CHAIN_FAILED",
  SessionRestoreFailed: "SESSION_RESTORE_FAILED",
  OriginNotAllowed: "ORIGIN_NOT_ALLOWED",
  BridgeDispatchFailed: "BRIDGE_DISPATCH_FAILED",
  Unknown: "UNKNOWN_ERROR",
} as const;

export type PortalErrorCode =
  (typeof PortalErrorCode)[keyof typeof PortalErrorCode];

export class PortalError extends Error {
  readonly code: PortalErrorCode;
  readonly details?: unknown;

  constructor(
    code: PortalErrorCode,
    message: string,
    details?: unknown,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "PortalError";
    this.code = code;
    this.details = details;
  }
}

export function isPortalError(error: unknown): error is PortalError {
  return error instanceof PortalError;
}

export function normalizeError(error: unknown): PortalError {
  if (isPortalError(error)) {
    return error;
  }

  if (error instanceof Error) {
    return new PortalError(
      PortalErrorCode.Unknown,
      error.message,
      undefined,
      { cause: error },
    );
  }

  return new PortalError(
    PortalErrorCode.Unknown,
    "An unexpected error occurred.",
    error,
  );
}

export function toErrorPayload(error: unknown): BridgeErrorPayload {
  const normalized = normalizeError(error);

  return {
    code: normalized.code,
    message: normalized.message,
    details: normalized.details,
  };
}

export function createPortalError(
  code: PortalErrorCode,
  message: string,
  details?: unknown,
): PortalError {
  return new PortalError(code, message, details);
}

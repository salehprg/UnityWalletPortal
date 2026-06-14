import {
  ACTION_TO_FAILURE_EVENT,
  ACTION_TO_SUCCESS_EVENT,
  BridgeAction,
  BridgeEvent,
  type BridgeResponse,
} from "@/bridge/messageTypes";
import { walletRouter } from "@/adapters/WalletRouter";
import { normalizeError, toErrorPayload } from "@/lib/errors";
import { portalStore } from "@/lib/store";
import { safeParseBridgeMessage } from "@/lib/schemas";
import type { LoadingKey } from "@/lib/store";
import type {
  ConnectRequest,
  GetTokenBalancesRequest,
  ReadContractRequest,
  SignMessageRequest,
  SwitchChainRequest,
  TransactionRequest,
} from "@/types/wallet";

const ACTION_TO_LOADING_KEY: Record<BridgeAction, LoadingKey> = {
  [BridgeAction.ConnectWallet]: "connect",
  [BridgeAction.DisconnectWallet]: "disconnect",
  [BridgeAction.SendTransaction]: "sendTransaction",
  [BridgeAction.ReadContract]: "readContract",
  [BridgeAction.SignMessage]: "signMessage",
  [BridgeAction.SwitchChain]: "switchChain",
  [BridgeAction.GetWalletInfo]: "getWalletInfo",
  [BridgeAction.GetTokenBalances]: "getTokenBalances",
};

class UnityBridgeManager {
  private static instance: UnityBridgeManager | null = null;
  private initialized = false;
  private allowedOrigins: Set<string>;

  private constructor() {
    const envOrigins =
      process.env.NEXT_PUBLIC_PORTAL_ALLOWED_ORIGINS ?? "";
    this.allowedOrigins = new Set(
      envOrigins
        .split(",")
        .map((o) => o.trim())
        .filter(Boolean),
    );
  }

  static getInstance(): UnityBridgeManager {
    if (!UnityBridgeManager.instance) {
      UnityBridgeManager.instance = new UnityBridgeManager();
    }
    return UnityBridgeManager.instance;
  }

  init(): void {
    if (this.initialized || typeof window === "undefined") {
      return;
    }
    window.addEventListener("message", this.handleMessage);
    this.initialized = true;
  }

  destroy(): void {
    if (!this.initialized || typeof window === "undefined") {
      return;
    }
    window.removeEventListener("message", this.handleMessage);
    this.initialized = false;
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  private isOriginAllowed(origin: string): boolean {
    if (this.allowedOrigins.size === 0) {
      return true;
    }
    return this.allowedOrigins.has(origin);
  }

  private getTarget(sourceOrigin: string): Window | null {
    if (typeof window === "undefined") {
      return null;
    }
    if (window.opener && window.opener !== window) {
      return window.opener as Window;
    }
    if (window.parent && window.parent !== window) {
      return window.parent;
    }
    return null;
  }

  sendResponse(response: BridgeResponse, targetOrigin = "*"): void {
    const target = this.getTarget(targetOrigin);
    if (!target) {
      return;
    }
    target.postMessage(response, targetOrigin === "*" ? "*" : targetOrigin);
  }

  private handleMessage = async (event: MessageEvent): Promise<void> => {
    if (!this.isOriginAllowed(event.origin)) {
      return;
    }

    let requestId = "unknown";

    try {
      const rawEnvelope = event.data as unknown;
      if (
        rawEnvelope !== null &&
        typeof rawEnvelope === "object" &&
        "requestId" in rawEnvelope &&
        typeof (rawEnvelope as Record<string, unknown>).requestId === "string"
      ) {
        requestId = (rawEnvelope as Record<string, unknown>).requestId as string;
      }

      const parseResult = safeParseBridgeMessage(event.data);

      if (!parseResult.success) {
        this.sendResponse(
          {
            event: BridgeEvent.WalletInfo,
            requestId,
            success: false,
            payload: {
              code: "VALIDATION_ERROR",
              message: parseResult.error.message,
              details: parseResult.error.flatten(),
            },
          },
          event.origin,
        );
        return;
      }

      const { action, requestId: parsedRequestId, payload } = parseResult.data;
      requestId = parsedRequestId;

      const loadingKey = ACTION_TO_LOADING_KEY[action];
      portalStore.setLoading(loadingKey, true);
      portalStore.clearError();

      let result: unknown;

      try {
        result = await this.dispatch(action, payload);
      } finally {
        portalStore.clearLoading(loadingKey);
      }

      const successEvent = ACTION_TO_SUCCESS_EVENT[action];

      this.sendResponse(
        {
          event: successEvent,
          requestId,
          success: true,
          payload: result as Record<string, unknown>,
        },
        event.origin,
      );
    } catch (error) {
      portalStore.setError(normalizeError(error));

      const failureEvent =
        ACTION_TO_FAILURE_EVENT[
          (
            (event.data as Record<string, unknown>)
              ?.action as BridgeAction
          ) ?? BridgeAction.ConnectWallet
        ] ?? BridgeEvent.WalletInfo;

      this.sendResponse(
        {
          event: failureEvent,
          requestId,
          success: false,
          payload: toErrorPayload(error),
        },
        event.origin,
      );
    }
  };

  private async dispatch(
    action: BridgeAction,
    payload: unknown,
  ): Promise<unknown> {
    switch (action) {
      case BridgeAction.ConnectWallet: {
        const req = payload as ConnectRequest;
        return walletRouter.getAdapter(req.chainId).connect(req);
      }

      case BridgeAction.DisconnectWallet: {
        return walletRouter.getCurrentAdapter().disconnect();
      }

      case BridgeAction.SendTransaction: {
        const req = payload as TransactionRequest;
        return walletRouter.getAdapter(req.chainId).sendTransaction(req);
      }

      case BridgeAction.ReadContract: {
        const req = payload as ReadContractRequest;
        return walletRouter.getAdapter(req.chainId).readContract(req);
      }

      case BridgeAction.SignMessage: {
        const req = payload as SignMessageRequest;
        return walletRouter.getAdapter(req.chainId).signMessage(req);
      }

      case BridgeAction.SwitchChain: {
        const req = payload as SwitchChainRequest;
        return walletRouter.getAdapter().switchChain(req);
      }

      case BridgeAction.GetWalletInfo: {
        return walletRouter.getCurrentAdapter().getWalletInfo();
      }

      case BridgeAction.GetTokenBalances: {
        const req = payload as GetTokenBalancesRequest;
        return walletRouter
          .getAdapter(req.chainId)
          .getTokenBalances(req);
      }
    }
  }
}

export const unityBridgeManager = UnityBridgeManager.getInstance();

import { getErrorMessage } from "@/portal-bundle/bridges/bridgeHandler";
import { emitSendTransactionResult } from "@/portal-bundle/bridges/utility";
import { getBridgeNamespace, parseChainId } from "@/portal-bundle/chainRouting";
import { mountWalletPortalApp } from "@/portal-bundle/WalletPortalApp";
import { getAccount } from "@wagmi/core";
import { wagmiConfig } from "@/config/wagmi";
import { reownWagmiConfig } from "@/portal-bundle/config/reown-bundle";
import type {
  BridgeAction,
  BridgeEventDetail,
  ContractCallPayload,
  TxDataPayload,
  WalletPortalAPI,
} from "@/portal-bundle/types";
import type {
  ConnectRequest,
  ConnectResponse,
  DisconnectResponse,
  GetTokenBalancesRequest,
  GetTokenBalancesResponse,
  ReadContractRequest,
  ReadContractResponse,
  SignMessageRequest,
  SignMessageResponse,
  SwitchChainRequest,
  SwitchChainResponse,
  TransactionRequest,
  TransactionResponse,
  SendRawTransactionResponse,
  WalletAdapterKind,
  WalletInfo,
  WriteContractResponse,
} from "@/types/wallet";
import type { Address } from "viem";

let activeNamespace: "agw" | "reown" | null = null;
let bridgeDebug = false;

const BRIDGE_DEBUG_ENV =
  (import.meta.env.NEXT_PUBLIC_PORTAL_BRIDGE_DEBUG ?? "").toLowerCase() ===
  "true";

function isBridgeDebugEnabled(): boolean {
  if (BRIDGE_DEBUG_ENV || bridgeDebug) {
    return true;
  }

  if (typeof window === "undefined") {
    return false;
  }

  return Boolean(
    (window as Window & { __WALLET_BRIDGE_DEBUG__?: boolean })
      .__WALLET_BRIDGE_DEBUG__,
  );
}

function logBridgeDispatcher(
  direction: "dispatch" | "resolve" | "reject",
  eventName: string,
  data?: unknown,
): void {
  if (!isBridgeDebugEnabled()) {
    return;
  }

  const label = `[WalletBridge][${direction}] ${eventName}`;
  if (typeof data === "undefined") {
    console.log(label);
    return;
  }

  console.log(label, data);
}

function getPreferredNamespace(): "agw" | "reown" {
  if (activeNamespace) {
    return activeNamespace;
  }

  const reownAccount = getAccount(reownWagmiConfig);
  if (reownAccount.status === "connected") {
    return "reown";
  }

  const agwAccount = getAccount(wagmiConfig);
  if (agwAccount.status === "connected") {
    return "agw";
  }

  return "reown";
}

function dispatchBridgeEvent(
  namespace: "agw" | "reown",
  action: BridgeAction,
  detail: BridgeEventDetail,
): Promise<unknown> {
  const eventName = `${namespace}:${action}`;
  logBridgeDispatcher("dispatch", eventName, detail.payload);

  return new Promise((resolve, reject) => {
    window.dispatchEvent(
      new CustomEvent(eventName, {
        detail: {
          ...detail,
          resolve: (value: unknown) => {
            logBridgeDispatcher("resolve", eventName, value);
            resolve(value);
          },
          reject: (reason: unknown) => {
            logBridgeDispatcher("reject", eventName, reason);
            reject(reason);
          },
        },
      }),
    );
  });
}

function dispatchAgwEvent<TPayload>(
  action: BridgeAction,
  detail: BridgeEventDetail<TPayload>,
): Promise<unknown> {
  const eventName = `agw:${action}`;
  logBridgeDispatcher("dispatch", eventName, detail.payload);

  return new Promise((resolve, reject) => {
    const rawPayload = detail.payload as unknown;
    const rawChainId =
      rawPayload &&
      typeof rawPayload === "object" &&
      "chainId" in rawPayload
        ? (rawPayload as { chainId?: unknown }).chainId
        : undefined;
    const parsedChainId =
      typeof rawChainId === "number" ? rawChainId : undefined;
    if (parsedChainId) {
      logBridgeDispatcher("dispatch", "agw:setChain", { chainId: parsedChainId });
      window.dispatchEvent(
        new CustomEvent("agw:setChain", { detail: { chainId: parsedChainId } }),
      );
    }

    const wrappedDetail = {
      ...detail,
      resolve: (value: unknown) => {
        logBridgeDispatcher("resolve", eventName, value);
        resolve(value);
      },
      reject: (reason: unknown) => {
        logBridgeDispatcher("reject", eventName, reason);
        reject(reason);
      },
    };

    queueMicrotask(() => {
      window.dispatchEvent(
        new CustomEvent(eventName, {
          detail: wrappedDetail,
        }),
      );
    });
  });
}

function resolveDispatchNamespace<TPayload>(
  detail: BridgeEventDetail<TPayload>,
  namespaceOverride?: "agw" | "reown",
): "agw" | "reown" {
  if (namespaceOverride) {
    return namespaceOverride;
  }

  const rawPayload = detail.payload as unknown;
  const rawChainId =
    rawPayload &&
    typeof rawPayload === "object" &&
    "chainId" in rawPayload
      ? (rawPayload as { chainId?: unknown }).chainId
      : undefined;

  if (typeof rawChainId !== "undefined" && rawChainId !== null) {
    return getBridgeNamespace(parseChainId(rawChainId as string | number));
  }

  return getPreferredNamespace();
}

function dispatchPortalEvent<TPayload>(
  action: BridgeAction,
  detail: BridgeEventDetail<TPayload>,
  options?: {
    namespaceOverride?: "agw" | "reown";
    persistNamespace?: boolean;
  },
): Promise<unknown> {
  const namespace = resolveDispatchNamespace(detail, options?.namespaceOverride);
  if (options?.persistNamespace) {
    activeNamespace = namespace;
  }

  if (namespace === "agw") {
    return dispatchAgwEvent(action, detail);
  }

  return dispatchBridgeEvent(namespace, action, detail);
}

function getAdapterKind(): WalletAdapterKind {
  return getPreferredNamespace() === "agw" ? "abstract" : "reown";
}

function parseOptionalJson<T>(
  raw: string | undefined,
  label: string,
): T | undefined {
  if (!raw) {
    return undefined;
  }

  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error(`Invalid ${label} JSON payload.`);
  }
}

export const walletPortalApi: WalletPortalAPI = {
  _root: null,
  _containerEl: null,
  get debug() {
    return bridgeDebug;
  },
  set debug(value: boolean) {
    bridgeDebug = value;
  },
  onConnected: null,
  onSigned: null,
  onDisconnected: null,
  onError: null,
  onAccountChanged: null,
  onChainChanged: null,
  onSendTransactionResult: null,

  mount(containerElement: HTMLElement) {
    this._containerEl = containerElement;
    mountWalletPortalApp(containerElement);
  },

  async connect(
    request: ConnectRequest | string | number = {},
  ): Promise<ConnectResponse> {
    try {
      const parsedRequest =
        typeof request === "string" || typeof request === "number"
          ? { chainId: parseChainId(request) }
          : request;
      const result = await dispatchPortalEvent(
        "connect",
        {
          payload: parsedRequest,
        },
        { persistNamespace: true },
      );

      return result as ConnectResponse;
    } catch (error) {
      const message = getErrorMessage(error, "Connect failed.");
      this.onError?.(message);
      const chainId =
        typeof request === "string" || typeof request === "number"
          ? parseChainId(request)
          : (request.chainId ?? 0);
      return {
        address: "0x" as Address,
        chainId,
        adapter: getAdapterKind(),
        isConnected: false,
        rejected: true,
        error: message,
      };
    }
  },

  async disconnect(): Promise<DisconnectResponse> {
    try {
      const settled = await Promise.allSettled([
        dispatchPortalEvent(
          "disconnect",
          { payload: {} },
          { namespaceOverride: "agw" },
        ),
        dispatchPortalEvent(
          "disconnect",
          { payload: {} },
          { namespaceOverride: "reown" },
        ),
      ]);

      for (const entry of settled) {
        if (entry.status === "fulfilled") {
          activeNamespace = null;
          return entry.value as DisconnectResponse;
        }
      }

      throw new Error("Disconnect failed.");
    } catch (error) {
      const message = getErrorMessage(error, "Disconnect failed.");
      this.onError?.(message);
      return { isConnected: false, rejected: true, error: message };
    }
  },

  async signMessage(request: SignMessageRequest): Promise<SignMessageResponse> {
    try {
      const result = await dispatchPortalEvent("signMessage", {
        payload: request,
      });
      return result as SignMessageResponse;
    } catch (error) {
      const message = getErrorMessage(error, "Sign message failed.");
      this.onError?.(message);
      return {
        signature: "",
        message: request.message,
        address: "0x" as Address,
        rejected: true,
        error: message,
      };
    }
  },

  async sendTransaction(
    request: TransactionRequest,
  ): Promise<TransactionResponse> {
    try {
      const result = await dispatchPortalEvent("sendTransaction", {
        payload: request,
      });
      return result as TransactionResponse;
    } catch (error) {
      const message = getErrorMessage(error, "Send transaction failed.");
      const result: TransactionResponse = {
        hash: "",
        chainId: request.chainId ?? 0,
        rejected: true,
        error: message,
      };
      console.log("emitSendTransactionResult ")
      emitSendTransactionResult(result);
      console.log(`emit error ${message}`)
      this.onError?.(message);
      return result;
    }
  },

  async sendRawTransaction(txHash: string): Promise<SendRawTransactionResponse> {
    try {
      if (!txHash || typeof txHash !== "string") {
        throw new Error("txHash is required.");
      }

      const result = await dispatchPortalEvent("sendRawTransaction", {
        payload: { txHash },
      });
      return result as SendRawTransactionResponse;
    } catch (error) {
      const message = getErrorMessage(error, "Send raw transaction failed.");
      this.onError?.(message);
      return { txHash: txHash ?? "", rejected: true, error: message };
    }
  },

  async readContract(request: ReadContractRequest): Promise<ReadContractResponse> {
    try {
      const result = await dispatchPortalEvent("readContract", {
        payload: request,
      });
      return result as ReadContractResponse;
    } catch (error) {
      const message = getErrorMessage(error, "Read contract failed.");
      this.onError?.(message);
      return {
        result: null,
        chainId: request.chainId ?? 0,
        address: request.address,
        functionName: request.functionName,
        rejected: true,
        error: message,
      };
    }
  },

  async switchChain(request: SwitchChainRequest): Promise<SwitchChainResponse> {
    try {
      const parsedChainId = parseChainId(request.chainId);
      const result = await dispatchPortalEvent(
        "switchChain",
        {
          payload: { chainId: parsedChainId },
        },
        { persistNamespace: true },
      );
      return result as SwitchChainResponse;
    } catch (error) {
      const message = getErrorMessage(error, "Switch chain failed.");
      this.onError?.(message);
      return {
        chainId: parseChainId(request.chainId),
        adapter: getAdapterKind(),
        rejected: true,
        error: message,
      };
    }
  },

  async getWalletInfo(): Promise<WalletInfo> {
    try {
      const result = await dispatchPortalEvent(
        "getWalletInfo",
        {
          payload: {},
        },
      );
      return result as WalletInfo;
    } catch (error) {
      const message = getErrorMessage(error, "Get wallet info failed.");
      this.onError?.(message);
      return {
        address: "0x" as Address,
        chainId: 0,
        adapter: getAdapterKind(),
        isConnected: false,
        rejected: true,
        error: message,
      };
    }
  },

  async getTokenBalances(
    request: GetTokenBalancesRequest = {},
  ): Promise<GetTokenBalancesResponse> {
    try {
      const result = await dispatchPortalEvent("getTokenBalances", {
        payload: request,
      });
      return result as GetTokenBalancesResponse;
    } catch (error) {
      const message = getErrorMessage(error, "Get token balances failed.");
      this.onError?.(message);
      return {
        chainId: request.chainId ?? 0,
        address: "0x" as Address,
        balances: [],
        rejected: true,
        error: message,
      };
    }
  },

  async signTransaction(
    chainId: string | number,
    txDataJson: string,
  ): Promise<TransactionResponse> {
    let parsedChainId = 0;
    try {
      parsedChainId = parseChainId(chainId);
      const txData = parseOptionalJson<TxDataPayload>(txDataJson, "transaction");

      if (!txData) {
        throw new Error("Transaction payload is required.");
      }

      return this.sendTransaction({
        chainId: parsedChainId as TransactionRequest["chainId"],
        to: txData.to as `0x${string}`,
        data: (txData.data as `0x${string}` | undefined) ?? undefined,
        value: txData.value,
      });
    } catch (error) {
      const message = getErrorMessage(error, "Sign transaction failed.");
      this.onError?.(message);
      return {
        hash: "",
        chainId: parsedChainId,
        rejected: true,
        error: message,
      };
    }
  },

  async writeContract(
    chainId: string | number,
    contractCallJson: string,
  ): Promise<WriteContractResponse> {
    try {
      const parsedChainId = parseChainId(chainId);
      const contractCall = parseOptionalJson<ContractCallPayload>(
        contractCallJson,
        "contract call",
      );

      if (!contractCall) {
        throw new Error("Contract call payload is required.");
      }

      const result = await dispatchPortalEvent("writeContract", {
        payload: { chainId: parsedChainId, contractCall },
      });

      return result as WriteContractResponse;
    } catch (error) {
      const message = getErrorMessage(error, "Write contract failed.");
      this.onError?.(message);
      return { hash: "", rejected: true, error: message };
    }
  },
};

export function installWalletPortalGlobal(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.WalletPortal = walletPortalApi;
}

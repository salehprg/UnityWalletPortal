import { connect, getAccount } from "@wagmi/core";
import { abstractWalletConnector } from "@abstract-foundation/agw-react/connectors";
import { wagmiConfig } from "@/config/wagmi";
import { createPortalError, PortalErrorCode } from "@/lib/errors";
import { persistSession } from "@/lib/session";
import {
  sharedDisconnect,
  sharedGetTokenBalances,
  sharedGetWalletInfo,
  sharedReadContract,
  sharedSendTransaction,
  sharedSignMessage,
  sharedSwitchChain,
} from "@/adapters/walletActions";
import type { IWalletAdapter } from "@/adapters/IWalletAdapter";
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
  WalletInfo,
} from "@/types/wallet";

export class AbstractWalletAdapter implements IWalletAdapter {
  async connect(_req: ConnectRequest): Promise<ConnectResponse> {
    const existing = getAccount(wagmiConfig);
    if (
      existing.status === "connected" &&
      existing.address &&
      existing.chainId === 2741
    ) {
      return {
        address: existing.address,
        chainId: existing.chainId,
        adapter: "abstract",
        isConnected: true,
      };
    }

    try {
      // AGW connect relies on opening a popup. In iframe bridge flows, postMessage-
      // initiated calls usually do not have a trusted user activation, so popup open
      // can be blocked by the browser.
      if (
        typeof window !== "undefined" &&
        window.parent !== window &&
        "userActivation" in navigator &&
        !navigator.userActivation.isActive
      ) {
        throw createPortalError(
          PortalErrorCode.ConnectionFailed,
          "Abstract connect requires a direct user interaction inside the portal frame. " +
            "Use popup mode for connect, or let the user click Connect in the portal iframe.",
        );
      }

      const agwConnector =
        wagmiConfig.connectors.find(
          (c) =>
            c.id === "agw" ||
            c.id === "abstract" ||
            c.name === "Abstract" ||
            c.name === "Abstract Global Wallet" ||
            c.id.toLowerCase().includes("abstract"),
        ) ?? abstractWalletConnector();

      const result = await connect(wagmiConfig, {
        connector: agwConnector,
        chainId: 2741,
      });

      const address = result.accounts[0];
      const chainId = result.chainId;

      persistSession({ address, chainId, adapter: "abstract", updatedAt: Date.now() });

      return { address, chainId, adapter: "abstract", isConnected: true };
    } catch (error) {
      const message =
        error instanceof Error ? error.message.trim() : "";
      const popupBlocked =
        message.length === 0 ||
        /popup|blocked|user activation/i.test(message);

      throw createPortalError(
        PortalErrorCode.ConnectionFailed,
        popupBlocked
          ? "Abstract Global Wallet popup was blocked. Trigger connect from a direct user click in the portal, or use popup mode instead of iframe mode for Abstract connect."
          : "Abstract Global Wallet connection failed.",
        error,
      );
    }
  }

  async disconnect(): Promise<DisconnectResponse> {
    return sharedDisconnect();
  }

  async signMessage(req: SignMessageRequest): Promise<SignMessageResponse> {
    return sharedSignMessage(req);
  }

  async sendTransaction(req: TransactionRequest): Promise<TransactionResponse> {
    return sharedSendTransaction(req);
  }

  async readContract(req: ReadContractRequest): Promise<ReadContractResponse> {
    return sharedReadContract(req);
  }

  async switchChain(req: SwitchChainRequest): Promise<SwitchChainResponse> {
    return sharedSwitchChain(req, "abstract");
  }

  async getWalletInfo(): Promise<WalletInfo> {
    return sharedGetWalletInfo("abstract");
  }

  async getTokenBalances(
    req: GetTokenBalancesRequest,
  ): Promise<GetTokenBalancesResponse> {
    return sharedGetTokenBalances(req, "abstract");
  }
}

import { getAccount, watchAccount } from "@wagmi/core";
import { wagmiConfig } from "@/config/wagmi";
import { getModal } from "@/config/appkit";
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

const CONNECT_TIMEOUT_MS = 5 * 60 * 1000;

export class ReownWalletAdapter implements IWalletAdapter {
  async connect(req: ConnectRequest): Promise<ConnectResponse> {
    const existing = getAccount(wagmiConfig);
    if (existing.status === "connected" && existing.address) {
      if (!req.chainId || existing.chainId === req.chainId) {
        return {
          address: existing.address,
          chainId: existing.chainId!,
          adapter: "reown",
          isConnected: true,
        };
      }
    }

    const modal = getModal();
    if (!modal) {
      throw createPortalError(
        PortalErrorCode.ConnectionFailed,
        "AppKit modal is not initialized. Call initAppKit() first.",
      );
    }

    modal.open({ view: "Connect" });

    return new Promise<ConnectResponse>((resolve, reject) => {
      const timeout = setTimeout(() => {
        unwatch();
        reject(
          createPortalError(
            PortalErrorCode.ConnectionFailed,
            "Wallet connection timed out after 5 minutes.",
          ),
        );
      }, CONNECT_TIMEOUT_MS);

      const unwatch = watchAccount(wagmiConfig, {
        onChange(account) {
          if (account.status === "connected" && account.address) {
            clearTimeout(timeout);
            unwatch();

            const response: ConnectResponse = {
              address: account.address,
              chainId: account.chainId!,
              adapter: "reown",
              isConnected: true,
            };

            persistSession({
              address: account.address,
              chainId: account.chainId!,
              adapter: "reown",
              updatedAt: Date.now(),
            });

            resolve(response);
          }
        },
      });
    });
  }

  async disconnect(): Promise<DisconnectResponse> {
    const modal = getModal();
    modal?.close();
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
    return sharedSwitchChain(req, "reown");
  }

  async getWalletInfo(): Promise<WalletInfo> {
    return sharedGetWalletInfo("reown");
  }

  async getTokenBalances(
    req: GetTokenBalancesRequest,
  ): Promise<GetTokenBalancesResponse> {
    return sharedGetTokenBalances(req, "reown");
  }
}

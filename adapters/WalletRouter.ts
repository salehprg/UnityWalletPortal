import { getAccount } from "@wagmi/core";
import { wagmiConfig } from "@/config/wagmi";
import { ABSTRACT_CHAIN_ID } from "@/types/wallet";
import { AbstractWalletAdapter } from "@/adapters/AbstractWalletAdapter";
import { ReownWalletAdapter } from "@/adapters/ReownWalletAdapter";
import type { IWalletAdapter } from "@/adapters/IWalletAdapter";

class WalletRouter {
  private readonly abstractAdapter: AbstractWalletAdapter;
  private readonly reownAdapter: ReownWalletAdapter;

  constructor() {
    this.abstractAdapter = new AbstractWalletAdapter();
    this.reownAdapter = new ReownWalletAdapter();
  }

  getAdapter(chainId?: number): IWalletAdapter {
    const targetChainId = chainId ?? this.getCurrentChainId();
    return targetChainId === ABSTRACT_CHAIN_ID
      ? this.abstractAdapter
      : this.reownAdapter;
  }

  getCurrentAdapter(): IWalletAdapter {
    return this.getAdapter(this.getCurrentChainId());
  }

  private getCurrentChainId(): number {
    const account = getAccount(wagmiConfig);
    return account.chainId ?? 1;
  }

  getAbstractAdapter(): AbstractWalletAdapter {
    return this.abstractAdapter;
  }

  getReownAdapter(): ReownWalletAdapter {
    return this.reownAdapter;
  }
}

export const walletRouter = new WalletRouter();

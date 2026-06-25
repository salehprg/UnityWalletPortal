import { createStorage } from "@wagmi/core";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import type { Config } from "@wagmi/core";
import { CHAIN_NETWORK_MAP, isSupportedChainId } from "@/config/chains";
import { isAbstractChain } from "@/portal-bundle/chainRouting";

export const reownProjectId =
  import.meta.env.NEXT_PUBLIC_REOWN_PROJECT_ID ?? "";

let activeChainId: number | null = null;
let reownWagmiAdapter: WagmiAdapter | null = null;
let reownWagmiConfig: Config | null = null;

export function getReownWagmiConfig(): Config {
  if (!reownWagmiConfig) {
    throw new Error(
      "Reown stack is not initialized. Call ensureReownStack(chainId) first.",
    );
  }

  return reownWagmiConfig;
}

export function getReownWagmiAdapter(): WagmiAdapter {
  if (!reownWagmiAdapter) {
    throw new Error(
      "Reown stack is not initialized. Call ensureReownStack(chainId) first.",
    );
  }

  return reownWagmiAdapter;
}

export function getActiveReownChainId(): number | null {
  return activeChainId;
}

export function ensureReownStack(chainId: number): {
  adapter: WagmiAdapter;
  config: Config;
} {
  if (!isSupportedChainId(chainId)) {
    throw new Error(`Unsupported chainId: ${chainId}`);
  }

  if (isAbstractChain(chainId)) {
    throw new Error(`Chain ${chainId} must use the AGW stack, not Reown.`);
  }

  if (
    activeChainId === chainId &&
    reownWagmiAdapter &&
    reownWagmiConfig
  ) {
    return { adapter: reownWagmiAdapter, config: reownWagmiConfig };
  }

  const network = CHAIN_NETWORK_MAP[chainId];

  reownWagmiAdapter = new WagmiAdapter({
    storage: createStorage({ storage: localStorage }),
    ssr: false,
    projectId: reownProjectId,
    networks: [network],
  });
  reownWagmiConfig = reownWagmiAdapter.wagmiConfig as Config;
  activeChainId = chainId;

  return { adapter: reownWagmiAdapter, config: reownWagmiConfig };
}

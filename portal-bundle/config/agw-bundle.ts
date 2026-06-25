import { createStorage } from "@wagmi/core";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { abstractWalletConnector } from "@abstract-foundation/agw-react/connectors";
import type { Config } from "@wagmi/core";
import type { AppKitNetwork } from "@reown/appkit/networks";
import { CHAIN_NETWORK_MAP } from "@/config/chains";
import { ABSTRACT_TESTNET_CHAIN_ID, isAbstractChain } from "@/portal-bundle/chainRouting";
import { reownProjectId } from "@/portal-bundle/config/reown-bundle";
import { ABSTRACT_CHAIN_ID } from "@/types/wallet";

const abstractTestnetNetwork: AppKitNetwork = {
  id: ABSTRACT_TESTNET_CHAIN_ID,
  name: "Abstract Testnet",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: {
      http: ["https://api.testnet.abs.xyz"],
    },
  },
};

let activeChainId: number | null = null;
let agwWagmiConfig: Config | null = null;

function resolveAgwNetwork(chainId: number): AppKitNetwork {
  if (chainId === ABSTRACT_CHAIN_ID) {
    return CHAIN_NETWORK_MAP[ABSTRACT_CHAIN_ID];
  }

  if (chainId === ABSTRACT_TESTNET_CHAIN_ID) {
    return abstractTestnetNetwork;
  }

  throw new Error(`Unsupported AGW chainId: ${chainId}`);
}

export function getAgwWagmiConfig(): Config {
  if (!agwWagmiConfig) {
    throw new Error(
      "AGW stack is not initialized. Call ensureAgwStack(chainId) first.",
    );
  }

  return agwWagmiConfig;
}

export function getActiveAgwChainId(): number | null {
  return activeChainId;
}

export function ensureAgwStack(chainId: number): Config {
  if (!isAbstractChain(chainId)) {
    throw new Error(`Chain ${chainId} must use the Reown stack, not AGW.`);
  }

  if (activeChainId === chainId && agwWagmiConfig) {
    return agwWagmiConfig;
  }

  const network = resolveAgwNetwork(chainId);

  const adapter = new WagmiAdapter({
    storage: createStorage({ storage: localStorage }),
    ssr: false,
    projectId: reownProjectId,
    networks: [network],
    connectors: [abstractWalletConnector()],
  });

  agwWagmiConfig = adapter.wagmiConfig as Config;
  activeChainId = chainId;

  return agwWagmiConfig;
}

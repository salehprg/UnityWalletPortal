import { createAppKit } from "@reown/appkit/react";
import type { AppKitNetwork } from "@reown/appkit/networks";
import { CHAIN_NETWORK_MAP, isSupportedChainId } from "@/config/chains";
import {
  ensureReownStack,
  getReownWagmiAdapter,
  reownProjectId,
} from "@/portal-bundle/config/reown-bundle";

function resolveAppUrl(): string {
  const configured = import.meta.env.NEXT_PUBLIC_APP_URL;
  if (configured) {
    return configured;
  }

  if (typeof window !== "undefined") {
    return window.location.origin;
  }

  return "https://neuroverse.game";
}

let modal: ReturnType<typeof createAppKit> | null = null;
let modalChainId: number | null = null;

function resolveReownNetwork(chainId: number): AppKitNetwork {
  if (!isSupportedChainId(chainId)) {
    throw new Error(`Unsupported chainId: ${chainId}`);
  }

  return CHAIN_NETWORK_MAP[chainId];
}

export function initBundleAppKit(
  chainId: number,
): ReturnType<typeof createAppKit> {
  ensureReownStack(chainId);

  if (modal && modalChainId === chainId) {
    return modal;
  }

  const appUrl = resolveAppUrl();
  const network = resolveReownNetwork(chainId);
  const adapter = getReownWagmiAdapter();

  modal = createAppKit({
    adapters: [adapter],
    networks: [network] as [AppKitNetwork, ...AppKitNetwork[]],
    projectId: reownProjectId,
    metadata: {
      name: "Neuroverse Wallet Portal",
      description: "Wallet portal for Neuroverse Unity WebGL game",
      url: appUrl,
      icons: [`${appUrl}/icon.png`],
    },
    features: {
      analytics: false,
      email: false,
      socials: false,
    },
    themeMode: "dark",
  });
  modalChainId = chainId;

  return modal;
}

export function getBundleModal(): ReturnType<typeof createAppKit> | null {
  return modal;
}

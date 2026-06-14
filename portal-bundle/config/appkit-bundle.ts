import { createAppKit } from "@reown/appkit/react";
import {
  reownProjectId,
  reownWagmiAdapter,
} from "@/portal-bundle/config/reown-bundle";
import { SUPPORTED_NETWORKS } from "@/config/chains";
import { ABSTRACT_CHAIN_ID } from "@/types/wallet";

const reownNetworks = SUPPORTED_NETWORKS.filter(
  (network) => network.id !== ABSTRACT_CHAIN_ID,
);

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

export function initBundleAppKit(): ReturnType<typeof createAppKit> {
  if (modal) {
    return modal;
  }

  const appUrl = resolveAppUrl();

  modal = createAppKit({
    adapters: [reownWagmiAdapter],
    networks: reownNetworks as [typeof reownNetworks[number], ...typeof reownNetworks],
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

  return modal;
}

export function getBundleModal(): ReturnType<typeof createAppKit> | null {
  return modal;
}

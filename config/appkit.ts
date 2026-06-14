"use client";

import { createAppKit } from "@reown/appkit/react";
import { wagmiAdapter, networks, projectId } from "@/config/wagmi";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ??
  (typeof window !== "undefined" ? window.location.origin : "https://neuroverse.game");

let _modal: ReturnType<typeof createAppKit> | null = null;

export function initAppKit(): ReturnType<typeof createAppKit> {
  if (_modal) {
    return _modal;
  }

  _modal = createAppKit({
    adapters: [wagmiAdapter],
    networks,
    projectId,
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

  return _modal;
}

export function getModal(): ReturnType<typeof createAppKit> | null {
  return _modal;
}

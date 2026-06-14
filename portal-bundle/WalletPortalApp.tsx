"use client";

import { useEffect, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { AbstractWalletProvider } from "@abstract-foundation/agw-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import type { Chain } from "viem";
import { abstract, abstractTestnet } from "viem/chains";
import { ABSTRACT_TESTNET_CHAIN_ID } from "@/portal-bundle/chainRouting";
import { AGWBridgeController } from "@/portal-bundle/AGWBridgeController";
import { ReownBridgeController } from "@/portal-bundle/ReownBridgeController";
import { reownWagmiConfig } from "@/portal-bundle/config/reown-bundle";

const agwMountId = "wallet-portal-agw-root";
const reownMountId = "wallet-portal-reown-root";

let agwRoot: Root | null = null;
let reownRoot: Root | null = null;

function AGWProviderTree() {
  const [chain, setChain] = useState<Chain>(abstract);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ chainId: number }>).detail;
      setChain(
        detail.chainId === ABSTRACT_TESTNET_CHAIN_ID
          ? abstractTestnet
          : abstract,
      );
    };

    window.addEventListener("agw:setChain", handler);
    return () => window.removeEventListener("agw:setChain", handler);
  }, []);

  return (
    <AbstractWalletProvider key={chain.id} chain={chain}>
      <AGWBridgeController />
    </AbstractWalletProvider>
  );
}

function ReownProviderTree() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 60_000, retry: 1 },
        },
      }),
  );

  return (
    <WagmiProvider config={reownWagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <ReownBridgeController />
      </QueryClientProvider>
    </WagmiProvider>
  );
}

function ensureChildRoot(parent: HTMLElement, id: string): HTMLElement {
  let child = parent.querySelector<HTMLElement>(`#${id}`);
  if (!child) {
    child = document.createElement("div");
    child.id = id;
    child.style.display = "contents";
    parent.appendChild(child);
  }
  return child;
}

export function mountWalletPortalApp(containerElement: HTMLElement): void {
  const agwContainer = ensureChildRoot(containerElement, agwMountId);
  const reownContainer = ensureChildRoot(containerElement, reownMountId);

  if (!agwRoot) {
    agwRoot = createRoot(agwContainer);
    agwRoot.render(<AGWProviderTree />);
  }

  if (!reownRoot) {
    reownRoot = createRoot(reownContainer);
    reownRoot.render(<ReownProviderTree />);
  }
}

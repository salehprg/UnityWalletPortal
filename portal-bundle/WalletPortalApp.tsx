"use client";

import { useEffect, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { AbstractWalletProvider } from "@abstract-foundation/agw-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import type { Config } from "@wagmi/core";
import type { Chain } from "viem";
import { abstract, abstractTestnet } from "viem/chains";
import {
  ABSTRACT_TESTNET_CHAIN_ID,
  getBridgeNamespace,
} from "@/portal-bundle/chainRouting";
import { AGWBridgeController } from "@/portal-bundle/AGWBridgeController";
import { ReownBridgeController } from "@/portal-bundle/ReownBridgeController";
import { ensureAgwStack } from "@/portal-bundle/config/agw-bundle";
import { initBundleAppKit } from "@/portal-bundle/config/appkit-bundle";
import { ensureReownStack } from "@/portal-bundle/config/reown-bundle";
import {
  signalBridgeReady,
  waitForBridgeReady,
} from "@/portal-bundle/providerReady";

const agwMountId = "wallet-portal-agw-root";
const reownMountId = "wallet-portal-reown-root";

let portalContainer: HTMLElement | null = null;
let agwRoot: Root | null = null;
let reownRoot: Root | null = null;
let mountedChainId: number | null = null;
let mountedNamespace: "agw" | "reown" | null = null;

function resolveAgwChain(chainId: number): Chain {
  return chainId === ABSTRACT_TESTNET_CHAIN_ID ? abstractTestnet : abstract;
}

function AGWProviderTree({ chainId }: { chainId: number }) {
  const [chain, setChain] = useState<Chain>(() => resolveAgwChain(chainId));

  useEffect(() => {
    setChain(resolveAgwChain(chainId));
  }, [chainId]);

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

function ReownProviderTree({
  config,
  chainId,
}: {
  config: Config;
  chainId: number;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 60_000, retry: 1 },
        },
      }),
  );

  return (
    <WagmiProvider config={config} key={chainId}>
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
  portalContainer = containerElement;
  ensureChildRoot(containerElement, agwMountId);
  ensureChildRoot(containerElement, reownMountId);
}

export async function ensureProvidersForChain(chainId: number): Promise<void> {
  if (!portalContainer) {
    throw new Error("WalletPortal is not mounted. Call WalletPortal.mount() first.");
  }

  const namespace = getBridgeNamespace(chainId);

  if (mountedNamespace === namespace && mountedChainId === chainId) {
    return;
  }

  const readyPromise = waitForBridgeReady();

  if (namespace === "reown") {
    const { config } = ensureReownStack(chainId);
    initBundleAppKit(chainId);

    const reownContainer = ensureChildRoot(portalContainer, reownMountId);
    if (!reownRoot) {
      reownRoot = createRoot(reownContainer);
    }

    reownRoot.render(<ReownProviderTree config={config} chainId={chainId} />);
  } else {
    ensureAgwStack(chainId);

    const agwContainer = ensureChildRoot(portalContainer, agwMountId);
    if (!agwRoot) {
      agwRoot = createRoot(agwContainer);
    }

    agwRoot.render(<AGWProviderTree chainId={chainId} />);
  }

  await readyPromise;

  mountedNamespace = namespace;
  mountedChainId = chainId;
}

export function getMountedProviderState(): {
  namespace: "agw" | "reown" | null;
  chainId: number | null;
} {
  return {
    namespace: mountedNamespace,
    chainId: mountedChainId,
  };
}

export function resetMountedProviders(): void {
  mountedChainId = null;
  mountedNamespace = null;
}

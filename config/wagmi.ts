import { cookieStorage, createStorage } from "@wagmi/core";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { abstractWalletConnector } from "@abstract-foundation/agw-react/connectors";
import type { Config } from "@wagmi/core";
import { SUPPORTED_NETWORKS } from "@/config/chains";

export const projectId = process.env.NEXT_PUBLIC_REOWN_PROJECT_ID ?? "";

if (!projectId && typeof window !== "undefined") {
  console.warn(
    "[WalletPortal] NEXT_PUBLIC_REOWN_PROJECT_ID is not set. " +
      "Non-Abstract chains will not work correctly.",
  );
}

export const networks = SUPPORTED_NETWORKS;

export const agwConnectorFn = abstractWalletConnector();

export const wagmiAdapter = new WagmiAdapter({
  storage: createStorage({ storage: cookieStorage }),
  ssr: true,
  projectId,
  networks,
  connectors: [agwConnectorFn],
});

export const wagmiConfig: Config = wagmiAdapter.wagmiConfig as Config;

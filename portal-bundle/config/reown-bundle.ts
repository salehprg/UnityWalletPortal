import { createStorage } from "@wagmi/core";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import type { Config } from "@wagmi/core";
import { SUPPORTED_NETWORKS } from "@/config/chains";
import { ABSTRACT_CHAIN_ID } from "@/types/wallet";

export const reownProjectId =
  import.meta.env.NEXT_PUBLIC_REOWN_PROJECT_ID ?? "";

const reownNetworks = SUPPORTED_NETWORKS.filter(
  (network) => network.id !== ABSTRACT_CHAIN_ID,
) as typeof SUPPORTED_NETWORKS;

export const reownWagmiAdapter = new WagmiAdapter({
  storage: createStorage({ storage: localStorage }),
  ssr: false,
  projectId: reownProjectId,
  networks: reownNetworks,
});

export const reownWagmiConfig: Config =
  reownWagmiAdapter.wagmiConfig as Config;

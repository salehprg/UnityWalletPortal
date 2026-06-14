import type { AppKitNetwork } from "@reown/appkit/networks";
import type { Address } from "viem";
import { ABSTRACT_CHAIN_ID, SOMNIA_CHAIN_ID, type SupportedChainId } from "@/types/wallet";
import { abstract } from "@reown/appkit/networks";

export const somniaNetwork: AppKitNetwork = {
  id: SOMNIA_CHAIN_ID,
  name: "Somnia",
  nativeCurrency: { name: "Somi", symbol: "SOM", decimals: 18 },
  rpcUrls: {
    default: {
      http: [
        "https://api.infra.mainnet.somnia.network/",
      ],
    },
  },
  blockExplorers: {
    default: { name: "Somnia", url: "https://explorer.somnia.network/" },
  },
};

export const CHAIN_NETWORK_MAP: Record<SupportedChainId, AppKitNetwork> = {
  [ABSTRACT_CHAIN_ID]: abstract,
  [SOMNIA_CHAIN_ID]: somniaNetwork,
};

export const SUPPORTED_NETWORKS = Object.values(
  CHAIN_NETWORK_MAP,
) as [AppKitNetwork, ...AppKitNetwork[]];

export interface TokenInfo {
  address: Address;
  symbol: string;
  name: string;
  decimals: number;
}

export const CHAIN_TOKEN_LIST: Partial<Record<SupportedChainId, TokenInfo[]>> =
{
  [ABSTRACT_CHAIN_ID]: [
    {
      address: "0x84A71ccD554Cc1b02749b35d22F684CC8ec987e1",
      symbol: "USDC",
      name: "USD Coin",
      decimals: 6,
    },
  ],
  [SOMNIA_CHAIN_ID]: [
    {
      address: "0x84A71ccD554Cc1b02749b35d22F684CC8ec987e1",
      symbol: "USDC",
      name: "USD Coin",
      decimals: 6,
    },
  ],
};

export const CHAIN_NATIVE_CURRENCY: Record<
  SupportedChainId,
  { symbol: string; decimals: number; name: string }
> = {
  [ABSTRACT_CHAIN_ID]: { symbol: "ETH", decimals: 18, name: "Ether" },
  [SOMNIA_CHAIN_ID]: { symbol: "SOM", decimals: 18, name: "Somi" },
};

export function isSupportedChainId(
  chainId: number,
): chainId is SupportedChainId {
  return chainId in CHAIN_NETWORK_MAP;
}

import type { Address, Hex } from "viem";

export const ABSTRACT_CHAIN_ID = 2741 as const;
export const SOMNIA_CHAIN_ID = 5031 as const;

export const SUPPORTED_CHAIN_IDS = [
  ABSTRACT_CHAIN_ID,
  SOMNIA_CHAIN_ID,
] as const;

export type SupportedChainId = (typeof SUPPORTED_CHAIN_IDS)[number];

export type WalletAdapterKind = "abstract" | "reown";

export interface ConnectRequest {
  chainId?: SupportedChainId;
}

export interface ConnectResponse {
  address: Address;
  chainId: number;
  adapter: WalletAdapterKind;
  isConnected: boolean;
  rejected?: boolean;
  error?: string;
}

export interface DisconnectResponse {
  isConnected: false;
  rejected?: boolean;
  error?: string;
}

export interface SignMessageRequest {
  message: string;
  chainId?: SupportedChainId;
}

export interface SignMessageResponse {
  signature: Hex | "";
  message: string;
  address: Address;
  rejected?: boolean;
  error?: string;
}

export interface TransactionRequest {
  chainId?: SupportedChainId;
  to: Address;
  value?: string;
  data?: Hex;
  gas?: string;
  gasPrice?: string;
  maxFeePerGas?: string;
  maxPriorityFeePerGas?: string;
  nonce?: number;
}

export interface TransactionResponse {
  hash: Hex | "";
  chainId: number;
  rejected?: boolean;
  error?: string;
}

export interface ReadContractRequest {
  chainId?: SupportedChainId;
  address: Address;
  abi: readonly unknown[];
  functionName: string;
  args?: readonly unknown[];
}

export interface ReadContractResponse {
  result: unknown;
  chainId: number;
  address: Address;
  functionName: string;
  rejected?: boolean;
  error?: string;
}

export interface SwitchChainRequest {
  chainId: SupportedChainId;
}

export interface SwitchChainResponse {
  chainId: number;
  adapter: WalletAdapterKind;
  rejected?: boolean;
  error?: string;
}

export interface WalletInfo {
  address: Address;
  chainId: number;
  adapter: WalletAdapterKind;
  isConnected: boolean;
  connectorId?: string;
  connectorName?: string;
  rejected?: boolean;
  error?: string;
}

export interface WriteContractResponse {
  hash: Hex | "";
  rejected?: boolean;
  error?: string;
}

export interface SendRawTransactionResponse {
  txHash: string;
  rejected?: boolean;
  error?: string;
}

export interface TokenBalance {
  address: Address;
  symbol: string;
  name: string;
  decimals: number;
  balance: string;
  formatted: string;
  isNative: boolean;
}

export interface GetTokenBalancesRequest {
  chainId?: SupportedChainId;
  tokenAddresses?: Address[];
}

export interface GetTokenBalancesResponse {
  chainId: number;
  address: Address;
  balances: TokenBalance[];
  rejected?: boolean;
  error?: string;
}

export interface WalletSession {
  address: Address;
  chainId: number;
  adapter: WalletAdapterKind;
  updatedAt: number;
}

"use client";

import {
  getAccount,
  getBalance,
  readContract as wagmiReadContract,
  type Config,
} from "@wagmi/core";

import { formatUnits, type Address, } from "viem";
import {
  CHAIN_NATIVE_CURRENCY,
  CHAIN_TOKEN_LIST,
  isSupportedChainId,
} from "@/config/chains";
import type { BridgeEventDetail, WalletChangePayload } from "@/portal-bundle/types";
import { normalizeError } from "@/lib/errors";
import type {
  GetTokenBalancesRequest,
  GetTokenBalancesResponse,
  TransactionResponse,
} from "@/types/wallet";

export const CONNECT_TIMEOUT_MS = 0.5 * 60 * 1000;

const BRIDGE_DEBUG_ENV =
  (import.meta.env.NEXT_PUBLIC_PORTAL_BRIDGE_DEBUG ?? "").toLowerCase() ===
  "true";

function isBridgeDebugEnabled(): boolean {
  if (BRIDGE_DEBUG_ENV || window.WalletPortal?.debug) {
    return true;
  }

  return Boolean(
    (window as Window & { __WALLET_BRIDGE_DEBUG__?: boolean })
      .__WALLET_BRIDGE_DEBUG__,
  );
}

export function logBridgeEvent(eventName: string, data?: unknown): void {
  if (!isBridgeDebugEnabled()) {
    return;
  }

  const label = `[WalletBridge][event] ${eventName}`;
  if (typeof data === "undefined") {
    console.log(label);
    return;
  }

  console.log(label, data);
}

export function emitAccountChanged(payload: WalletChangePayload): void {
  logBridgeEvent("onAccountChanged", payload);
  window.WalletPortal.onAccountChanged?.(JSON.stringify(payload));
}

export function emitChainChanged(payload: WalletChangePayload): void {
  logBridgeEvent("onChainChanged", payload);
  window.WalletPortal.onChainChanged?.(JSON.stringify(payload));
}

export function emitSendTransactionResult(payload: TransactionResponse): void {
  logBridgeEvent("onSendTransactionResult", payload);
  window.WalletPortal.onSendTransactionResult?.(JSON.stringify(payload));
}
const ERC20_BALANCE_ABI = [
  {
    inputs: [{ name: "account", type: "address" }],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

export function emitError(error: unknown): void {
  const normalized = normalizeError(error);
  window.WalletPortal.onError?.(normalized.message);
}

export function getDetail<TPayload>(event: Event): BridgeEventDetail<TPayload> {
  return (event as CustomEvent<BridgeEventDetail<TPayload>>).detail;
}

export async function buildTokenBalances(
  config: Config,
  request: GetTokenBalancesRequest,
  adapter: "abstract" | "reown",
): Promise<GetTokenBalancesResponse> {
  const account = getAccount(config);
  if (account.status !== "connected" || !account.address) {
    throw new Error("No wallet is connected.");
  }

  const chainId = request.chainId ?? account.chainId ?? 1;
  const address = account.address;
  const balances: GetTokenBalancesResponse["balances"] = [];

  const native = isSupportedChainId(chainId)
    ? CHAIN_NATIVE_CURRENCY[chainId]
    : { symbol: "ETH", decimals: 18, name: "Ether" };

  try {
    const nativeBalance = await getBalance(config, { address, chainId });
    balances.push({
      address: "0x0000000000000000000000000000000000000000",
      symbol: native.symbol,
      name: native.name,
      decimals: native.decimals,
      balance: nativeBalance.value.toString(),
      formatted: nativeBalance.formatted,
      isNative: true,
    });
  } catch {
    // Non-fatal: native balance read can fail on some providers.
  }

  const tokenAddresses: Address[] =
    request.tokenAddresses ??
    (isSupportedChainId(chainId)
      ? (CHAIN_TOKEN_LIST[chainId]?.map((token) => token.address) ?? [])
      : []);

  const tokenMetaMap = new Map<
    Address,
    { symbol: string; name: string; decimals: number }
  >();

  if (isSupportedChainId(chainId)) {
    for (const token of CHAIN_TOKEN_LIST[chainId] ?? []) {
      tokenMetaMap.set(token.address.toLowerCase() as Address, {
        symbol: token.symbol,
        name: token.name,
        decimals: token.decimals,
      });
    }
  }

  await Promise.all(
    tokenAddresses.map(async (tokenAddress) => {
      try {
        const value = (await wagmiReadContract(config, {
          address: tokenAddress,
          abi: ERC20_BALANCE_ABI,
          functionName: "balanceOf",
          args: [address],
          chainId,
        })) as bigint;

        const meta = tokenMetaMap.get(
          tokenAddress.toLowerCase() as Address,
        ) ?? { symbol: "???", name: "Unknown Token", decimals: 18 };

        balances.push({
          address: tokenAddress,
          symbol: meta.symbol,
          name: meta.name,
          decimals: meta.decimals,
          balance: value.toString(),
          formatted: formatUnits(value, meta.decimals),
          isNative: false,
        });
      } catch {
        // Non-fatal: skip tokens that fail to read.
      }
    }),
  );

  void adapter;
  return { chainId, address, balances };
}

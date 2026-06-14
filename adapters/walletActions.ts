import {
  getAccount,
  getBalance,
  readContract as wagmiReadContract,
  sendTransaction as wagmiSendTransaction,
  signMessage as wagmiSignMessage,
  switchChain as wagmiSwitchChain,
  disconnect as wagmiDisconnect,
} from "@wagmi/core";
import { formatUnits } from "viem";
import type { Abi, Address } from "viem";
import { wagmiConfig } from "@/config/wagmi";
import {
  CHAIN_TOKEN_LIST,
  CHAIN_NATIVE_CURRENCY,
  isSupportedChainId,
} from "@/config/chains";
import { createPortalError, PortalErrorCode } from "@/lib/errors";
import { clearStoredSession, persistSession } from "@/lib/session";
import type {
  DisconnectResponse,
  GetTokenBalancesRequest,
  GetTokenBalancesResponse,
  ReadContractRequest,
  ReadContractResponse,
  SignMessageRequest,
  SignMessageResponse,
  SwitchChainRequest,
  SwitchChainResponse,
  TokenBalance,
  TransactionRequest,
  TransactionResponse,
  WalletAdapterKind,
  WalletInfo,
} from "@/types/wallet";

function requireConnected(): Address {
  const account = getAccount(wagmiConfig);
  if (account.status !== "connected" || !account.address) {
    throw createPortalError(
      PortalErrorCode.WalletNotConnected,
      "No wallet is connected.",
    );
  }
  return account.address;
}

export async function sharedDisconnect(): Promise<DisconnectResponse> {
  try {
    await wagmiDisconnect(wagmiConfig);
    clearStoredSession();
    return { isConnected: false };
  } catch (error) {
    throw createPortalError(
      PortalErrorCode.DisconnectionFailed,
      "Failed to disconnect wallet.",
      error,
    );
  }
}

export async function sharedSignMessage(
  req: SignMessageRequest,
): Promise<SignMessageResponse> {
  const address = requireConnected();
  try {
    const signature = await wagmiSignMessage(wagmiConfig, {
      message: req.message,
    });
    return { signature, message: req.message, address };
  } catch (error) {
    throw createPortalError(
      PortalErrorCode.SignMessageFailed,
      "Failed to sign message.",
      error,
    );
  }
}

export async function sharedSendTransaction(
  req: TransactionRequest,
): Promise<TransactionResponse> {
  requireConnected();
  try {
    const account = getAccount(wagmiConfig);
    const chainId = req.chainId ?? account.chainId;

    const hash = await wagmiSendTransaction(wagmiConfig, {
      to: req.to,
      value: req.value !== undefined ? BigInt(req.value) : undefined,
      data: req.data,
      gas: req.gas !== undefined ? BigInt(req.gas) : undefined,
      gasPrice:
        req.gasPrice !== undefined ? BigInt(req.gasPrice) : undefined,
      maxFeePerGas:
        req.maxFeePerGas !== undefined
          ? BigInt(req.maxFeePerGas)
          : undefined,
      maxPriorityFeePerGas:
        req.maxPriorityFeePerGas !== undefined
          ? BigInt(req.maxPriorityFeePerGas)
          : undefined,
      nonce: req.nonce,
      chainId,
    });

    return { hash, chainId: chainId! };
  } catch (error) {
    throw createPortalError(
      PortalErrorCode.TransactionFailed,
      "Transaction failed.",
      error,
    );
  }
}

export async function sharedReadContract(
  req: ReadContractRequest,
): Promise<ReadContractResponse> {
  try {
    const account = getAccount(wagmiConfig);
    const chainId = req.chainId ?? account.chainId;

    const result = await wagmiReadContract(wagmiConfig, {
      address: req.address,
      abi: req.abi as Abi,
      functionName: req.functionName,
      args: req.args as readonly unknown[],
      chainId,
    });

    return {
      result,
      chainId: chainId!,
      address: req.address,
      functionName: req.functionName,
    };
  } catch (error) {
    throw createPortalError(
      PortalErrorCode.ReadContractFailed,
      "Failed to read contract.",
      error,
    );
  }
}

export async function sharedSwitchChain(
  req: SwitchChainRequest,
  adapterKind: WalletAdapterKind,
): Promise<SwitchChainResponse> {
  requireConnected();
  try {
    await wagmiSwitchChain(wagmiConfig, { chainId: req.chainId });

    const account = getAccount(wagmiConfig);
    if (account.address) {
      persistSession({
        address: account.address,
        chainId: req.chainId,
        adapter: adapterKind,
        updatedAt: Date.now(),
      });
    }

    return { chainId: req.chainId, adapter: adapterKind };
  } catch (error) {
    throw createPortalError(
      PortalErrorCode.SwitchChainFailed,
      `Failed to switch to chain ${req.chainId}.`,
      error,
    );
  }
}

export async function sharedGetWalletInfo(
  adapterKind: WalletAdapterKind,
): Promise<WalletInfo> {
  const account = getAccount(wagmiConfig);

  return {
    address: account.address ?? ("0x" as Address),
    chainId: account.chainId ?? 0,
    adapter: adapterKind,
    isConnected: account.status === "connected",
    connectorId: account.connector?.id,
    connectorName: account.connector?.name,
  };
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

export async function sharedGetTokenBalances(
  req: GetTokenBalancesRequest,
  adapterKind: WalletAdapterKind,
): Promise<GetTokenBalancesResponse> {
  const address = requireConnected();
  const account = getAccount(wagmiConfig);
  const rawChainId = req.chainId ?? account.chainId ?? 1;
  const chainId = rawChainId as number;

  const balances: TokenBalance[] = [];

  const native = isSupportedChainId(chainId)
    ? CHAIN_NATIVE_CURRENCY[chainId]
    : { symbol: "ETH", decimals: 18, name: "Ether" };

  try {
    const nativeBal = await getBalance(wagmiConfig, { address, chainId });
    balances.push({
      address: "0x0000000000000000000000000000000000000000",
      symbol: native.symbol,
      name: native.name,
      decimals: native.decimals,
      balance: nativeBal.value.toString(),
      formatted: nativeBal.formatted,
      isNative: true,
    });
  } catch {
    // Non-fatal: native balance fetch failed
  }

  const tokenAddresses: Address[] =
    req.tokenAddresses ??
    (isSupportedChainId(chainId)
      ? (CHAIN_TOKEN_LIST[chainId]?.map((t) => t.address) ?? [])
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
        const rawBal = await wagmiReadContract(wagmiConfig, {
          address: tokenAddress,
          abi: ERC20_BALANCE_ABI,
          functionName: "balanceOf",
          args: [address],
          chainId,
        });

        const meta = tokenMetaMap.get(
          tokenAddress.toLowerCase() as Address,
        ) ?? { symbol: "???", name: "Unknown Token", decimals: 18 };

        const value = rawBal as bigint;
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
        // Non-fatal: skip tokens that fail to read
      }
    }),
  );

  void adapterKind;

  return { chainId, address, balances };
}

import { ABSTRACT_CHAIN_ID } from "@/types/wallet";

export const ABSTRACT_TESTNET_CHAIN_ID = 11_124;

const ABSTRACT_CHAIN_IDS = new Set([
  ABSTRACT_CHAIN_ID,
  ABSTRACT_TESTNET_CHAIN_ID,
]);

export function parseChainId(chainId: string | number): number {
  const parsed =
    typeof chainId === "string" ? Number.parseInt(chainId, 10) : chainId;

  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Invalid chainId: ${String(chainId)}`);
  }

  return parsed;
}

export function isAbstractChain(chainId: string | number): boolean {
  const parsed = parseChainId(chainId);
  return ABSTRACT_CHAIN_IDS.has(parsed);
}

export function getBridgeNamespace(chainId: string | number): "agw" | "reown" {
  return isAbstractChain(chainId) ? "agw" : "reown";
}

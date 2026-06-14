import { z } from "zod";
import { BridgeAction } from "@/bridge/messageTypes";
import { SUPPORTED_CHAIN_IDS } from "@/types/wallet";

const addressSchema = z
  .string()
  .regex(/^0x[a-fA-F0-9]{40}$/, "Invalid Ethereum address");

const hexSchema = z
  .string()
  .regex(/^0x[a-fA-F0-9]*$/, "Invalid hex string");

const uintStringSchema = z
  .string()
  .regex(/^\d+$/, "Must be a non-negative integer string");

const supportedChainIdSchema = z.union(
  SUPPORTED_CHAIN_IDS.map((chainId) => z.literal(chainId)) as [
    z.ZodLiteral<(typeof SUPPORTED_CHAIN_IDS)[number]>,
    z.ZodLiteral<(typeof SUPPORTED_CHAIN_IDS)[number]>,
    ...z.ZodLiteral<(typeof SUPPORTED_CHAIN_IDS)[number]>[],
  ],
);

export const connectRequestSchema = z.object({
  chainId: supportedChainIdSchema.optional(),
});

export const disconnectRequestSchema = z.object({}).strict();

export const signMessageRequestSchema = z.object({
  message: z.string().min(1, "Message is required"),
  chainId: supportedChainIdSchema.optional(),
});

export const transactionRequestSchema = z.object({
  chainId: supportedChainIdSchema.optional(),
  to: addressSchema,
  value: uintStringSchema.optional(),
  data: hexSchema.optional(),
  gas: uintStringSchema.optional(),
  gasPrice: uintStringSchema.optional(),
  maxFeePerGas: uintStringSchema.optional(),
  maxPriorityFeePerGas: uintStringSchema.optional(),
  nonce: z.number().int().nonnegative().optional(),
});

export const readContractRequestSchema = z.object({
  chainId: supportedChainIdSchema.optional(),
  address: addressSchema,
  abi: z.array(z.unknown()).min(1, "ABI must contain at least one item"),
  functionName: z.string().min(1, "functionName is required"),
  args: z.array(z.unknown()).optional(),
});

export const switchChainRequestSchema = z.object({
  chainId: supportedChainIdSchema,
});

export const getWalletInfoRequestSchema = z.object({}).strict();

export const getTokenBalancesRequestSchema = z.object({
  chainId: supportedChainIdSchema.optional(),
  tokenAddresses: z.array(addressSchema).optional(),
});

export const bridgePayloadSchemas = {
  [BridgeAction.ConnectWallet]: connectRequestSchema,
  [BridgeAction.DisconnectWallet]: disconnectRequestSchema,
  [BridgeAction.SendTransaction]: transactionRequestSchema,
  [BridgeAction.ReadContract]: readContractRequestSchema,
  [BridgeAction.SignMessage]: signMessageRequestSchema,
  [BridgeAction.SwitchChain]: switchChainRequestSchema,
  [BridgeAction.GetWalletInfo]: getWalletInfoRequestSchema,
  [BridgeAction.GetTokenBalances]: getTokenBalancesRequestSchema,
} as const;

const bridgeActionSchema = z.enum([
  BridgeAction.ConnectWallet,
  BridgeAction.DisconnectWallet,
  BridgeAction.SendTransaction,
  BridgeAction.ReadContract,
  BridgeAction.SignMessage,
  BridgeAction.SwitchChain,
  BridgeAction.GetWalletInfo,
  BridgeAction.GetTokenBalances,
]);

export const bridgeMessageEnvelopeSchema = z
  .object({
    action: bridgeActionSchema,
    requestId: z.string().min(1, "requestId is required"),
    payload: z.unknown(),
  })
  .superRefine((value, ctx) => {
    const schema = bridgePayloadSchemas[value.action];

    if (!schema) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Unsupported action: ${value.action}`,
        path: ["action"],
      });
      return;
    }

    const result = schema.safeParse(value.payload);

    if (!result.success) {
      for (const issue of result.error.issues) {
        ctx.addIssue({
          ...issue,
          path: ["payload", ...issue.path],
        });
      }
    }
  });

export const bridgeResponseSchema = z.object({
  event: z.string().min(1),
  requestId: z.string().min(1),
  success: z.boolean(),
  payload: z.unknown(),
});

export type ConnectRequestInput = z.infer<typeof connectRequestSchema>;
export type SignMessageRequestInput = z.infer<typeof signMessageRequestSchema>;
export type TransactionRequestInput = z.infer<typeof transactionRequestSchema>;
export type ReadContractRequestInput = z.infer<typeof readContractRequestSchema>;
export type SwitchChainRequestInput = z.infer<typeof switchChainRequestSchema>;
export type GetTokenBalancesRequestInput = z.infer<
  typeof getTokenBalancesRequestSchema
>;

export type ParsedBridgeMessage = z.infer<typeof bridgeMessageEnvelopeSchema>;

export function parseBridgeMessage(data: unknown): ParsedBridgeMessage {
  return bridgeMessageEnvelopeSchema.parse(data);
}

export function safeParseBridgeMessage(data: unknown) {
  return bridgeMessageEnvelopeSchema.safeParse(data);
}

export function parseActionPayload<A extends BridgeAction>(
  action: A,
  payload: unknown,
): z.infer<(typeof bridgePayloadSchemas)[A]> {
  return bridgePayloadSchemas[action].parse(payload) as z.infer<
    (typeof bridgePayloadSchemas)[A]
  >;
}

import type {
  ConnectRequest,
  ConnectResponse,
  DisconnectResponse,
  GetTokenBalancesRequest,
  GetTokenBalancesResponse,
  ReadContractRequest,
  ReadContractResponse,
  SignMessageRequest,
  SignMessageResponse,
  SwitchChainRequest,
  SwitchChainResponse,
  TransactionRequest,
  TransactionResponse,
  WalletInfo,
} from "@/types/wallet";

export const BridgeAction = {
  ConnectWallet: "connectWallet",
  DisconnectWallet: "disconnectWallet",
  SendTransaction: "sendTransaction",
  ReadContract: "readContract",
  SignMessage: "signMessage",
  SwitchChain: "switchChain",
  GetWalletInfo: "getWalletInfo",
  GetTokenBalances: "getTokenBalances",
} as const;

export type BridgeAction = (typeof BridgeAction)[keyof typeof BridgeAction];

export const BridgeEvent = {
  WalletConnected: "walletConnected",
  WalletDisconnected: "walletDisconnected",
  TransactionCompleted: "transactionCompleted",
  TransactionFailed: "transactionFailed",
  MessageSigned: "messageSigned",
  ContractRead: "contractRead",
  ChainSwitched: "chainSwitched",
  WalletInfo: "walletInfo",
  Balances: "balances",
} as const;

export type BridgeEvent = (typeof BridgeEvent)[keyof typeof BridgeEvent];

export interface BridgeMessage<TPayload = unknown> {
  action: BridgeAction;
  requestId: string;
  payload: TPayload;
}

export interface BridgeResponse<TPayload = unknown> {
  event: BridgeEvent;
  requestId: string;
  success: boolean;
  payload: TPayload;
}

export type BridgeActionPayloadMap = {
  [BridgeAction.ConnectWallet]: ConnectRequest;
  [BridgeAction.DisconnectWallet]: Record<string, never>;
  [BridgeAction.SendTransaction]: TransactionRequest;
  [BridgeAction.ReadContract]: ReadContractRequest;
  [BridgeAction.SignMessage]: SignMessageRequest;
  [BridgeAction.SwitchChain]: SwitchChainRequest;
  [BridgeAction.GetWalletInfo]: Record<string, never>;
  [BridgeAction.GetTokenBalances]: GetTokenBalancesRequest;
};

export type BridgeEventPayloadMap = {
  [BridgeEvent.WalletConnected]: ConnectResponse;
  [BridgeEvent.WalletDisconnected]: DisconnectResponse;
  [BridgeEvent.TransactionCompleted]: TransactionResponse;
  [BridgeEvent.TransactionFailed]: BridgeErrorPayload;
  [BridgeEvent.MessageSigned]: SignMessageResponse;
  [BridgeEvent.ContractRead]: ReadContractResponse;
  [BridgeEvent.ChainSwitched]: SwitchChainResponse;
  [BridgeEvent.WalletInfo]: WalletInfo;
  [BridgeEvent.Balances]: GetTokenBalancesResponse;
};

export interface BridgeErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

export type TypedBridgeMessage<A extends BridgeAction = BridgeAction> =
  BridgeMessage<BridgeActionPayloadMap[A]>;

export type TypedBridgeResponse<E extends BridgeEvent = BridgeEvent> =
  BridgeResponse<BridgeEventPayloadMap[E]>;

export const ACTION_TO_SUCCESS_EVENT: Record<BridgeAction, BridgeEvent> = {
  [BridgeAction.ConnectWallet]: BridgeEvent.WalletConnected,
  [BridgeAction.DisconnectWallet]: BridgeEvent.WalletDisconnected,
  [BridgeAction.SendTransaction]: BridgeEvent.TransactionCompleted,
  [BridgeAction.ReadContract]: BridgeEvent.ContractRead,
  [BridgeAction.SignMessage]: BridgeEvent.MessageSigned,
  [BridgeAction.SwitchChain]: BridgeEvent.ChainSwitched,
  [BridgeAction.GetWalletInfo]: BridgeEvent.WalletInfo,
  [BridgeAction.GetTokenBalances]: BridgeEvent.Balances,
};

export const ACTION_TO_FAILURE_EVENT: Partial<Record<BridgeAction, BridgeEvent>> =
  {
    [BridgeAction.SendTransaction]: BridgeEvent.TransactionFailed,
  };

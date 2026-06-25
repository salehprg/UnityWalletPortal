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
  SendRawTransactionResponse,
  WalletInfo,
  WriteContractResponse,
} from "@/types/wallet";

export type WalletPortalCallback = ((value: string) => void) | null;

export interface WalletChangePayload {
  address: string;
  chainId: number;
}

export type BridgeAction =
  | "connect"
  | "disconnect"
  | "signMessage"
  | "sendTransaction"
  | "sendRawTransaction"
  | "readContract"
  | "switchChain"
  | "getWalletInfo"
  | "getTokenBalances"
  | "signTx"
  | "writeContract";

export interface WalletPortalAPI {
  _root: import("react-dom/client").Root | null;
  _containerEl: HTMLElement | null;
  /** When true, logs all bridge dispatch/resolve/reject events to the console. */
  debug: boolean;
  mount(containerElement: HTMLElement): void;
  connect(request?: ConnectRequest | string | number): Promise<ConnectResponse>;
  disconnect(): Promise<DisconnectResponse>;
  signMessage(request: SignMessageRequest): Promise<SignMessageResponse>;
  sendTransaction(request: TransactionRequest): Promise<TransactionResponse>;
  sendRawTransaction(txHash: string): Promise<SendRawTransactionResponse>;
  readContract(request: ReadContractRequest): Promise<ReadContractResponse>;
  switchChain(request: SwitchChainRequest): Promise<SwitchChainResponse>;
  getWalletInfo(): Promise<WalletInfo>;
  getTokenBalances(
    request?: GetTokenBalancesRequest,
  ): Promise<GetTokenBalancesResponse>;
  // Backward-compatible legacy methods.
  signTransaction(
    chainId: string | number,
    txDataJson: string,
  ): Promise<TransactionResponse>;
  writeContract(
    chainId: string | number,
    contractCallJson: string,
  ): Promise<WriteContractResponse>;
  onConnected: WalletPortalCallback;
  onSigned: WalletPortalCallback;
  onDisconnected: (() => void) | null;
  onError: WalletPortalCallback;
  onAccountChanged: WalletPortalCallback;
  onChainChanged: WalletPortalCallback;
  onSendTransactionResult: WalletPortalCallback;
}

export interface TxDataPayload {
  to: string;
  data?: string;
  value?: string;
}

export interface ContractCallPayload {
  address: string;
  abiJson: string;
  functionName: string;
  args?: unknown[];
}

export interface BridgeEventDetail<TPayload = unknown, TResult = unknown> {
  payload: TPayload;
  resolve?: (value: TResult) => void;
  reject?: (reason: unknown) => void;
}

declare global {
  interface Window {
    WalletPortal: WalletPortalAPI;
    WalletPortalBundle?: unknown;
  }
}

export {};

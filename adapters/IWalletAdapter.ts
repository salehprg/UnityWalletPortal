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

export interface IWalletAdapter {
  connect(req: ConnectRequest): Promise<ConnectResponse>;
  disconnect(): Promise<DisconnectResponse>;
  signMessage(req: SignMessageRequest): Promise<SignMessageResponse>;
  sendTransaction(req: TransactionRequest): Promise<TransactionResponse>;
  readContract(req: ReadContractRequest): Promise<ReadContractResponse>;
  switchChain(req: SwitchChainRequest): Promise<SwitchChainResponse>;
  getWalletInfo(): Promise<WalletInfo>;
  getTokenBalances(
    req: GetTokenBalancesRequest,
  ): Promise<GetTokenBalancesResponse>;
}

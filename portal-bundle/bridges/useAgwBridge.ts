
import { useEffect, useRef, type MutableRefObject } from "react";
import {
    useAbstractClient,
    useLoginWithAbstract,
} from "@abstract-foundation/agw-react";
import {
    getAccount,
    readContract as wagmiReadContract,
    switchChain as wagmiSwitchChain,
    watchAccount,
} from "@wagmi/core";
import {
    useAccount,
    useSignMessage,
    useSwitchChain,
} from "wagmi";
import { Abi, type Address, type Hex } from "viem";
import { getAgwWagmiConfig } from "@/portal-bundle/config/agw-bundle";
import type {
    ConnectRequest,
    ConnectResponse,
    GetTokenBalancesRequest,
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
import { resolveSuccess, resolveWithError } from "./bridgeHandler";
import { getDetail, buildTokenBalances, CONNECT_TIMEOUT_MS } from "./utility";

type PendingConnect = {
    settled: boolean;
    timeoutId: number | undefined;
    unwatch: () => void;
};

function clearPendingConnect(
    pendingConnectRef: MutableRefObject<PendingConnect | null>,
): void {
    const pending = pendingConnectRef.current;
    if (!pending) {
        return;
    }

    if (pending.timeoutId !== undefined) {
        window.clearTimeout(pending.timeoutId);
    }
    pending.unwatch();
    pendingConnectRef.current = null;
}


export function useAgwBridge(): void {
    const { login, logout } = useLoginWithAbstract();
    const { data: abstractClient } = useAbstractClient();
    const { address, chainId, isConnected } = useAccount();
    const { signMessageAsync } = useSignMessage();
    const { switchChainAsync } = useSwitchChain();
    const connectedAddressRef = useRef<string | null>(null);
    const pendingConnectRef = useRef<PendingConnect | null>(null);

    useEffect(() => {
        if (!isConnected || !address) {
            return;
        }

        if (connectedAddressRef.current === address) {
            return;
        }

        connectedAddressRef.current = address;
        window.WalletPortal.onConnected?.(address);
    }, [address, isConnected]);

    useEffect(() => {
        const onConnect = async (event: Event) => {
            const detail = getDetail<ConnectRequest>(event);
            const request = detail.payload ?? {};
            const targetChainId = request.chainId;

            try {
                if (isConnected && address) {
                    let resolvedChainId = chainId ?? targetChainId ?? 0;
                    if (targetChainId && chainId !== targetChainId) {
                        await switchChainAsync({ chainId: targetChainId });
                        resolvedChainId = targetChainId;
                    }

                    const response: ConnectResponse = {
                        address,
                        chainId: resolvedChainId,
                        adapter: "abstract",
                        isConnected: true,
                    };
                    resolveSuccess(
                        detail,
                        response,
                        { type: "connected", address },
                    );
                    return;
                }

                login();
                clearPendingConnect(pendingConnectRef);

                const pending: PendingConnect = {
                    settled: false,
                    timeoutId: undefined,
                    unwatch: () => undefined,
                };

                const settleConnect = (
                    onSettled: () => void,
                ): void => {
                    if (pending.settled) {
                        return;
                    }

                    pending.settled = true;
                    if (pending.timeoutId !== undefined) {
                        window.clearTimeout(pending.timeoutId);
                    }
                    pending.unwatch();
                    if (pendingConnectRef.current === pending) {
                        pendingConnectRef.current = null;
                    }
                    onSettled();
                };

                pending.timeoutId = window.setTimeout(() => {
                    settleConnect(() => {
                        resolveWithError(
                            detail,
                            new Error("Wallet connection timed out after 5 minutes."),
                            {
                                address: "0x" as Address,
                                chainId: targetChainId ?? 0,
                                adapter: "abstract",
                                isConnected: false,
                            },
                            "Wallet connection timed out after 5 minutes.",
                        );
                    });
                }, CONNECT_TIMEOUT_MS);

                const completeConnect = async (account: {
                    address: Address;
                    chainId?: number;
                }): Promise<void> => {
                    let resolvedChainId = account.chainId ?? targetChainId ?? 0;
                    if (targetChainId && account.chainId !== targetChainId) {
                        await wagmiSwitchChain(getAgwWagmiConfig(), { chainId: targetChainId });
                        resolvedChainId = targetChainId;
                    }

                    connectedAddressRef.current = account.address;
                    resolveSuccess(
                        detail,
                        {
                            address: account.address,
                            chainId: resolvedChainId,
                            adapter: "abstract",
                            isConnected: true,
                        } satisfies ConnectResponse,
                        { type: "connected", address: account.address },
                    );
                };

                pending.unwatch = watchAccount(getAgwWagmiConfig(), {
                    onChange(account) {
                        if (pending.settled) {
                            return;
                        }

                        if (account.status !== "connected" || !account.address) {
                            return;
                        }

                        void completeConnect(account)
                            .then(() => {
                                settleConnect(() => undefined);
                            })
                            .catch((error) => {
                                settleConnect(() => {
                                    resolveWithError(
                                        detail,
                                        error,
                                        {
                                            address: "0x" as Address,
                                            chainId: targetChainId ?? 0,
                                            adapter: "abstract",
                                            isConnected: false,
                                        },
                                        "Connect failed.",
                                    );
                                });
                            });
                    },
                });

                pendingConnectRef.current = pending;

                const currentAccount = getAccount(getAgwWagmiConfig());
                if (
                    currentAccount.status === "connected" &&
                    currentAccount.address &&
                    !pending.settled
                ) {
                    void completeConnect({
                        address: currentAccount.address,
                        chainId: currentAccount.chainId,
                    })
                        .then(() => {
                            settleConnect(() => undefined);
                        })
                        .catch((error) => {
                            settleConnect(() => {
                                resolveWithError(
                                    detail,
                                    error,
                                    {
                                        address: "0x" as Address,
                                        chainId: targetChainId ?? 0,
                                        adapter: "abstract",
                                        isConnected: false,
                                    },
                                    "Connect failed.",
                                );
                            });
                        });
                }
            } catch (error) {
                resolveWithError(
                    detail,
                    error,
                    {
                        address: "0x" as Address,
                        chainId: targetChainId ?? 0,
                        adapter: "abstract",
                        isConnected: false,
                    },
                    "Connect failed.",
                );
            }
        };

        const onSignTx = async (event: Event) => {
            const detail = getDetail<{ chainId?: number; txData: TransactionRequest }>(
                event,
            );
            const request = detail.payload.txData;

            try {
                if (!abstractClient) {
                    throw new Error("Abstract client is not ready.");
                }

                if (!request) {
                    throw new Error("Transaction payload is required.");
                }

                const hash = await abstractClient.sendTransaction({
                    to: request.to as Hex,
                    data: (request.data ?? "0x") as Hex,
                    value: BigInt(request.value ?? "0"),
                });

                const response: TransactionResponse = {
                    hash,
                    chainId: request.chainId ?? chainId ?? 0,
                };
                resolveSuccess(
                    detail,
                    response,
                    [
                        { type: "signed", value: hash },
                        { type: "sendTransactionResult", value: response },
                    ],
                );
            } catch (error) {
                resolveWithError(
                    detail,
                    error,
                    {
                        hash: "",
                        chainId: request?.chainId ?? chainId ?? 0,
                    },
                    "Send transaction failed.",
                    { type: "sendTransactionResult" },
                );
            }
        };

        const onWriteContract = async (event: Event) => {
            const detail = getDetail<{
                chainId?: number;
                contractCall: {
                    address: string;
                    abiJson: string;
                    functionName: string;
                    args?: unknown[];
                };
            }>(event);
            const contractCall = detail.payload.contractCall;

            try {
                if (!abstractClient) {
                    throw new Error("Abstract client is not ready.");
                }

                if (!contractCall) {
                    throw new Error("Contract call payload is required.");
                }

                const abi = JSON.parse(contractCall.abiJson) as Abi;

                const hash = await abstractClient.writeContract({
                    address: contractCall.address as Hex,
                    abi,
                    functionName: contractCall.functionName,
                    args: contractCall.args ?? [],
                });

                resolveSuccess(
                    detail,
                    { hash } satisfies WriteContractResponse,
                    { type: "signed", value: hash },
                );
            } catch (error) {
                resolveWithError(
                    detail,
                    error,
                    { hash: "" },
                    "Write contract failed.",
                );
            }
        };

        const onSignMessage = async (event: Event) => {
            const detail = getDetail<SignMessageRequest>(event);
            const request = detail.payload;

            try {
                const signature = await signMessageAsync({ message: request.message });
                const resolvedAddress =
                    connectedAddressRef.current ?? address ?? getAccount(getAgwWagmiConfig()).address;
                if (!resolvedAddress) {
                    throw new Error("No wallet is connected.");
                }

                const response: SignMessageResponse = {
                    signature,
                    message: request.message,
                    address: resolvedAddress as Address,
                };
                resolveSuccess(
                    detail,
                    response,
                    { type: "signed", value: signature },
                );
            } catch (error) {
                resolveWithError(
                    detail,
                    error,
                    {
                        signature: "",
                        message: request.message,
                        address: "0x" as Address,
                    },
                    "Sign message failed.",
                );
            }
        };

        const onSendTransaction = async (event: Event) => {
            const detail = getDetail<TransactionRequest>(event);
            const request = detail.payload;
            try {
                const hash = await abstractClient?.sendTransaction({
                    to: request.to as Hex,
                    data: (request.data ?? "0x") as Hex,
                    value: BigInt(request.value ?? "0"),
                });

                if (!hash) {
                    throw new Error("Abstract client is not ready.");
                }

                const response: TransactionResponse = {
                    hash,
                    chainId: request.chainId ?? chainId ?? 0,
                };
                resolveSuccess(
                    detail,
                    response,
                    [
                        { type: "signed", value: hash },
                        { type: "sendTransactionResult", value: response },
                    ],
                );
            } catch (error) {
                resolveWithError(
                    detail,
                    error,
                    {
                        hash: "",
                        chainId: request?.chainId ?? chainId ?? 0,
                    },
                    "Send transaction failed.",
                    { type: "sendTransactionResult" },
                );
            }
        };

        const onSendRawTransaction = async (event: Event) => {
            const detail = getDetail<{ txHash: string }>(event);
            try {
                const txHash = detail.payload?.txHash;
                if (!txHash) {
                    throw new Error("txHash is required.");
                }

                resolveSuccess(
                    detail,
                    { txHash } satisfies SendRawTransactionResponse,
                    { type: "signed", value: txHash },
                );
            } catch (error) {
                resolveWithError(
                    detail,
                    error,
                    { txHash: "" },
                    "Send raw transaction failed.",
                );
            }
        };

        const onReadContract = async (event: Event) => {
            const detail = getDetail<ReadContractRequest>(event);
            const request = detail.payload;

            try {
                const selectedChainId = request.chainId ?? chainId;
                const result = await wagmiReadContract(getAgwWagmiConfig(), {
                    address: request.address,
                    abi: request.abi as Abi,
                    functionName: request.functionName,
                    args: request.args as readonly unknown[],
                    chainId: selectedChainId,
                });

                resolveSuccess(detail, {
                    result,
                    chainId: selectedChainId ?? 0,
                    address: request.address,
                    functionName: request.functionName,
                } satisfies ReadContractResponse);
            } catch (error) {
                resolveWithError(
                    detail,
                    error,
                    {
                        result: null,
                        chainId: request.chainId ?? chainId ?? 0,
                        address: request.address,
                        functionName: request.functionName,
                    },
                    "Read contract failed.",
                );
            }
        };

        const onSwitchChain = async (event: Event) => {
            const detail = getDetail<SwitchChainRequest>(event);
            const request = detail.payload;

            try {
                await switchChainAsync({ chainId: request.chainId });
                resolveSuccess(detail, {
                    chainId: request.chainId,
                    adapter: "abstract",
                } satisfies SwitchChainResponse);
            } catch (error) {
                resolveWithError(
                    detail,
                    error,
                    {
                        chainId: request.chainId,
                        adapter: "abstract",
                    },
                    "Switch chain failed.",
                );
            }
        };

        const onGetWalletInfo = (event: Event) => {
            const detail = getDetail<Record<string, never>>(event);
            try {
                const account = getAccount(getAgwWagmiConfig());
                const resolvedAddress =
                    connectedAddressRef.current ?? address ?? account.address;
                const resolvedChainId = chainId ?? account.chainId ?? 0;
                const resolvedConnected =
                    isConnected || account.status === "connected" || Boolean(connectedAddressRef.current);
                resolveSuccess(detail, {
                    address: (resolvedAddress ?? "0x") as Address,
                    chainId: resolvedChainId,
                    adapter: "abstract",
                    isConnected: resolvedConnected,
                    connectorId: account.connector?.id,
                    connectorName: account.connector?.name,
                } satisfies WalletInfo);
            } catch (error) {
                resolveWithError(
                    detail,
                    error,
                    {
                        address: "0x" as Address,
                        chainId: 0,
                        adapter: "abstract",
                        isConnected: false,
                    },
                    "Get wallet info failed.",
                );
            }
        };

        const onGetTokenBalances = async (event: Event) => {
            const detail = getDetail<GetTokenBalancesRequest>(event);
            try {
                const response = await buildTokenBalances(
                    getAgwWagmiConfig(),
                    detail.payload ?? {},
                    "abstract",
                );
                resolveSuccess(detail, response);
            } catch (error) {
                resolveWithError(
                    detail,
                    error,
                    {
                        chainId: detail.payload?.chainId ?? chainId ?? 0,
                        address: "0x" as Address,
                        balances: [],
                    },
                    "Get token balances failed.",
                );
            }
        };

        const onDisconnect = async (event: Event) => {
            const detail = getDetail<Record<string, never>>(event);
            try {
                clearPendingConnect(pendingConnectRef);
                logout();
                connectedAddressRef.current = null;
                resolveSuccess(
                    detail,
                    { isConnected: false },
                    { type: "disconnected" },
                );
            } catch (error) {
                resolveWithError(
                    detail,
                    error,
                    { isConnected: false },
                    "Disconnect failed.",
                );
            }
        };

        window.addEventListener("agw:connect", onConnect);
        window.addEventListener("agw:signMessage", onSignMessage);
        window.addEventListener("agw:sendTransaction", onSendTransaction);
        window.addEventListener("agw:sendRawTransaction", onSendRawTransaction);
        window.addEventListener("agw:readContract", onReadContract);
        window.addEventListener("agw:switchChain", onSwitchChain);
        window.addEventListener("agw:getWalletInfo", onGetWalletInfo);
        window.addEventListener("agw:getTokenBalances", onGetTokenBalances);
        window.addEventListener("agw:signTx", onSignTx);
        window.addEventListener("agw:writeContract", onWriteContract);
        window.addEventListener("agw:disconnect", onDisconnect);

        return () => {
            clearPendingConnect(pendingConnectRef);
            window.removeEventListener("agw:connect", onConnect);
            window.removeEventListener("agw:signMessage", onSignMessage);
            window.removeEventListener("agw:sendTransaction", onSendTransaction);
            window.removeEventListener("agw:sendRawTransaction", onSendRawTransaction);
            window.removeEventListener("agw:readContract", onReadContract);
            window.removeEventListener("agw:switchChain", onSwitchChain);
            window.removeEventListener("agw:getWalletInfo", onGetWalletInfo);
            window.removeEventListener("agw:getTokenBalances", onGetTokenBalances);
            window.removeEventListener("agw:signTx", onSignTx);
            window.removeEventListener("agw:writeContract", onWriteContract);
            window.removeEventListener("agw:disconnect", onDisconnect);
        };
    }, [
        abstractClient,
        address,
        chainId,
        isConnected,
        login,
        logout,
        signMessageAsync,
        switchChainAsync,
    ]);
}

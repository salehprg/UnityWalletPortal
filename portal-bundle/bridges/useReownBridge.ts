import { useAccount, useDisconnect, useSendTransaction, useSignMessage, useSwitchChain, useWriteContract } from "wagmi";
import { resolveSuccess, resolveWithError } from "./bridgeHandler";
import { buildTokenBalances, CONNECT_TIMEOUT_MS, emitAccountChanged, emitChainChanged, getDetail } from "./utility";
import { useEffect, useRef } from "react";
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
import { getBundleModal } from "../config/appkit-bundle";
import {
    getAccount,
    readContract as wagmiReadContract,
    switchChain as wagmiSwitchChain,
    watchAccount,
} from "@wagmi/core";
import { getReownWagmiConfig } from "../config/reown-bundle";
import { Abi, Address, Hex } from "viem";

export function useReownBridge(): void {
    const { address, isConnected, chainId } = useAccount();
    const { disconnectAsync } = useDisconnect();
    const { sendTransactionAsync } = useSendTransaction();
    const { signMessageAsync } = useSignMessage();
    const { switchChainAsync } = useSwitchChain();
    const { writeContractAsync } = useWriteContract();
    const connectedAddressRef = useRef<string | null>(null);
    const connectedChainIdRef = useRef<number | null>(null);
    const isInitializedRef = useRef(false);

    useEffect(() => {
        const config = getReownWagmiConfig();
        const unwatch = watchAccount(config, {
            onChange(account, prevAccount) {
                const isNowConnected =
                    account.status === "connected" && Boolean(account.address);
                const wasConnected =
                    prevAccount.status === "connected" && Boolean(prevAccount.address);

                if (!isInitializedRef.current) {
                    isInitializedRef.current = true;
                    if (isNowConnected && account.address) {
                        connectedAddressRef.current = account.address;
                        connectedChainIdRef.current = account.chainId ?? null;
                        window.WalletPortal.onConnected?.(account.address);
                    }
                    return;
                }

                if (wasConnected && !isNowConnected) {
                    if (connectedAddressRef.current !== null) {
                        connectedAddressRef.current = null;
                        connectedChainIdRef.current = null;
                        window.WalletPortal.onDisconnected?.();
                    }
                    return;
                }

                if (!isNowConnected || !account.address) {
                    return;
                }

                const resolvedChainId = account.chainId ?? 0;

                if (account.address !== prevAccount.address) {
                    if (!wasConnected) {
                        if (connectedAddressRef.current !== account.address) {
                            connectedAddressRef.current = account.address;
                            connectedChainIdRef.current = account.chainId ?? null;
                            window.WalletPortal.onConnected?.(account.address);
                        } else {
                            connectedChainIdRef.current = account.chainId ?? null;
                        }
                    } else {
                        connectedAddressRef.current = account.address;
                        emitAccountChanged({
                            address: account.address,
                            chainId: resolvedChainId,
                        });
                    }
                }

                if (
                    account.chainId !== prevAccount.chainId &&
                    account.chainId !== undefined
                ) {
                    if (connectedChainIdRef.current === account.chainId) {
                        connectedChainIdRef.current = account.chainId;
                    } else {
                        connectedChainIdRef.current = account.chainId;
                        emitChainChanged({
                            address: account.address,
                            chainId: account.chainId,
                        });
                    }
                }
            },
        });

        return unwatch;
    }, []);

    useEffect(() => {
        const onConnect = (event: Event) => {
            const detail = getDetail<ConnectRequest>(event);
            const request = detail.payload ?? {};
            const targetChainId = request.chainId;

            try {
                if (isConnected && address) {
                    if (targetChainId && chainId !== targetChainId) {
                        connectedChainIdRef.current = targetChainId;
                        void switchChainAsync({ chainId: targetChainId })
                            .then(() => {
                                resolveSuccess(
                                    detail,
                                    {
                                        address,
                                        chainId: targetChainId,
                                        adapter: "reown",
                                        isConnected: true,
                                    } satisfies ConnectResponse,
                                    { type: "connected", address },
                                );
                            })
                            .catch((error) => {
                                resolveWithError(
                                    detail,
                                    error,
                                    {
                                        address: "0x" as Address,
                                        chainId: targetChainId,
                                        adapter: "reown",
                                        isConnected: false,
                                    },
                                    "Connect failed.",
                                );
                            });
                        return;
                    }

                    resolveSuccess(
                        detail,
                        {
                            address,
                            chainId: chainId ?? targetChainId ?? 0,
                            adapter: "reown",
                            isConnected: true,
                        } satisfies ConnectResponse,
                        { type: "connected", address },
                    );
                    return;
                }

                const modal = getBundleModal();
                if (!modal) {
                    throw new Error("Reown AppKit modal is not initialized.");
                }

                modal.open({ view: "Connect" });

                const timeout = window.setTimeout(() => {
                    unwatch();
                    resolveWithError(
                        detail,
                        new Error("Wallet connection timed out after 5 minutes."),
                        {
                            address: "0x" as Address,
                            chainId: targetChainId ?? 0,
                            adapter: "reown",
                            isConnected: false,
                        },
                        "Wallet connection timed out after 5 minutes.",
                    );
                }, CONNECT_TIMEOUT_MS);

                const unwatch = watchAccount(getReownWagmiConfig(), {
                    async onChange(account) {
                        if (account.status === "connected" && account.address) {
                            try {
                                let resolvedChainId = account.chainId ?? targetChainId ?? 0;
                                if (targetChainId && account.chainId !== targetChainId) {
                                    connectedChainIdRef.current = targetChainId;
                                    await wagmiSwitchChain(getReownWagmiConfig(), {
                                        chainId: targetChainId,
                                    });
                                    resolvedChainId = targetChainId;
                                }

                                window.clearTimeout(timeout);
                                unwatch();
                                connectedAddressRef.current = account.address;
                                resolveSuccess(
                                    detail,
                                    {
                                        address: account.address,
                                        chainId: resolvedChainId,
                                        adapter: "reown",
                                        isConnected: true,
                                    } satisfies ConnectResponse,
                                    { type: "connected", address: account.address },
                                );
                            } catch (error) {
                                window.clearTimeout(timeout);
                                unwatch();
                                resolveWithError(
                                    detail,
                                    error,
                                    {
                                        address: "0x" as Address,
                                        chainId: targetChainId ?? 0,
                                        adapter: "reown",
                                        isConnected: false,
                                    },
                                    "Connect failed.",
                                );
                            }
                        }
                    },
                });
            } catch (error) {
                resolveWithError(
                    detail,
                    error,
                    {
                        address: "0x" as Address,
                        chainId: targetChainId ?? 0,
                        adapter: "reown",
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
            const txData = detail.payload.txData;

            try {
                if (!txData) {
                    throw new Error("Transaction payload is required.");
                }

                const hash = await sendTransactionAsync({
                    to: txData.to as Hex,
                    data: (txData.data ?? "0x") as Hex,
                    value: BigInt(txData.value ?? "0"),
                    chainId: txData.chainId,
                });

                const response: TransactionResponse = {
                    hash,
                    chainId: txData.chainId ?? chainId ?? 0,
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
                        chainId: txData?.chainId ?? chainId ?? 0,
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
            const call = detail.payload.contractCall;

            try {
                if (!call) {
                    throw new Error("Contract call payload is required.");
                }

                const abi = JSON.parse(call.abiJson) as Abi;

                const hash = await writeContractAsync({
                    address: call.address as Hex,
                    abi,
                    functionName: call.functionName,
                    args: call.args ?? [],
                    chainId: detail.payload.chainId,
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
                if (!address) {
                    throw new Error("No wallet is connected.");
                }

                resolveSuccess(
                    detail,
                    {
                        signature,
                        message: request.message,
                        address,
                    } satisfies SignMessageResponse,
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
                const hash = await sendTransactionAsync({
                    to: request.to,
                    data: request.data,
                    value: request.value ? BigInt(request.value) : undefined,
                    gas: request.gas ? BigInt(request.gas) : undefined,
                    gasPrice: request.gasPrice ? BigInt(request.gasPrice) : undefined,
                    maxFeePerGas: request.maxFeePerGas
                        ? BigInt(request.maxFeePerGas)
                        : undefined,
                    maxPriorityFeePerGas: request.maxPriorityFeePerGas
                        ? BigInt(request.maxPriorityFeePerGas)
                        : undefined,
                    nonce: request.nonce,
                    chainId: request.chainId,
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
                const result = await wagmiReadContract(getReownWagmiConfig(), {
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
            try {
                connectedChainIdRef.current = detail.payload.chainId;
                await switchChainAsync({ chainId: detail.payload.chainId });
                resolveSuccess(detail, {
                    chainId: detail.payload.chainId,
                    adapter: "reown",
                } satisfies SwitchChainResponse);
            } catch (error) {
                resolveWithError(
                    detail,
                    error,
                    {
                        chainId: detail.payload.chainId,
                        adapter: "reown",
                    },
                    "Switch chain failed.",
                );
            }
        };

        const onGetWalletInfo = (event: Event) => {
            const detail = getDetail<Record<string, never>>(event);
            try {
                const account = getAccount(getReownWagmiConfig());
                resolveSuccess(detail, {
                    address: (account.address ?? "0x") as Address,
                    chainId: account.chainId ?? 0,
                    adapter: "reown",
                    isConnected: account.status === "connected",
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
                        adapter: "reown",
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
                    getReownWagmiConfig(),
                    detail.payload ?? {},
                    "reown",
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
                getBundleModal()?.close();
                await disconnectAsync();
                connectedAddressRef.current = null;
                connectedChainIdRef.current = null;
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

        window.addEventListener("reown:connect", onConnect);
        window.addEventListener("reown:signMessage", onSignMessage);
        window.addEventListener("reown:sendTransaction", onSendTransaction);
        window.addEventListener("reown:sendRawTransaction", onSendRawTransaction);
        window.addEventListener("reown:readContract", onReadContract);
        window.addEventListener("reown:switchChain", onSwitchChain);
        window.addEventListener("reown:getWalletInfo", onGetWalletInfo);
        window.addEventListener("reown:getTokenBalances", onGetTokenBalances);
        window.addEventListener("reown:signTx", onSignTx);
        window.addEventListener("reown:writeContract", onWriteContract);
        window.addEventListener("reown:disconnect", onDisconnect);

        return () => {
            window.removeEventListener("reown:connect", onConnect);
            window.removeEventListener("reown:signMessage", onSignMessage);
            window.removeEventListener("reown:sendTransaction", onSendTransaction);
            window.removeEventListener("reown:sendRawTransaction", onSendRawTransaction);
            window.removeEventListener("reown:readContract", onReadContract);
            window.removeEventListener("reown:switchChain", onSwitchChain);
            window.removeEventListener("reown:getWalletInfo", onGetWalletInfo);
            window.removeEventListener("reown:getTokenBalances", onGetTokenBalances);
            window.removeEventListener("reown:signTx", onSignTx);
            window.removeEventListener("reown:writeContract", onWriteContract);
            window.removeEventListener("reown:disconnect", onDisconnect);
        };
    }, [
        address,
        chainId,
        disconnectAsync,
        isConnected,
        signMessageAsync,
        sendTransactionAsync,
        switchChainAsync,
        writeContractAsync,
    ]);
}

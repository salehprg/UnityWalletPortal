"use client";

import { useCallback } from "react";
import { walletRouter } from "@/adapters/WalletRouter";
import { runPortalAction } from "@/hooks/runPortalAction";
import {
  usePortalError,
  usePortalLoading,
  usePortalSession,
} from "@/lib/store";
import type {
  ConnectRequest,
  ConnectResponse,
  DisconnectResponse,
} from "@/types/wallet";

export function useConnectWallet() {
  const isConnecting = usePortalLoading("connect");
  const isDisconnecting = usePortalLoading("disconnect");
  const error = usePortalError();
  const session = usePortalSession();

  const connect = useCallback(
    async (req: ConnectRequest = {}): Promise<ConnectResponse> => {
      return runPortalAction("connect", () =>
        walletRouter.getAdapter(req.chainId).connect(req),
      );
    },
    [],
  );

  const disconnect = useCallback(async (): Promise<DisconnectResponse> => {
    return runPortalAction("disconnect", () =>
      walletRouter.getCurrentAdapter().disconnect(),
    );
  }, []);

  return {
    connect,
    disconnect,
    isConnecting,
    isDisconnecting,
    isLoading: isConnecting || isDisconnecting,
    error,
    session,
    isConnected: session !== null,
  };
}

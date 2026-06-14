"use client";

import { useCallback } from "react";
import { walletRouter } from "@/adapters/WalletRouter";
import { runPortalAction } from "@/hooks/runPortalAction";
import { usePortalError, usePortalLoading } from "@/lib/store";
import type { TransactionRequest, TransactionResponse } from "@/types/wallet";

export function useSendTransaction() {
  const isLoading = usePortalLoading("sendTransaction");
  const error = usePortalError();

  const sendTransaction = useCallback(
    async (req: TransactionRequest): Promise<TransactionResponse> => {
      return runPortalAction("sendTransaction", () =>
        walletRouter.getAdapter(req.chainId).sendTransaction(req),
      );
    },
    [],
  );

  return { sendTransaction, isLoading, error };
}

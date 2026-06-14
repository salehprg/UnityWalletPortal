"use client";

import { useCallback } from "react";
import { walletRouter } from "@/adapters/WalletRouter";
import { runPortalAction } from "@/hooks/runPortalAction";
import { usePortalError, usePortalLoading } from "@/lib/store";
import type { SignMessageRequest, SignMessageResponse } from "@/types/wallet";

export function useSignMessage() {
  const isLoading = usePortalLoading("signMessage");
  const error = usePortalError();

  const signMessage = useCallback(
    async (req: SignMessageRequest): Promise<SignMessageResponse> => {
      return runPortalAction("signMessage", () =>
        walletRouter.getAdapter(req.chainId).signMessage(req),
      );
    },
    [],
  );

  return { signMessage, isLoading, error };
}

"use client";

import { useCallback } from "react";
import { walletRouter } from "@/adapters/WalletRouter";
import { runPortalAction } from "@/hooks/runPortalAction";
import { usePortalError, usePortalLoading } from "@/lib/store";
import type { ReadContractRequest, ReadContractResponse } from "@/types/wallet";

export function useReadContract() {
  const isLoading = usePortalLoading("readContract");
  const error = usePortalError();

  const readContract = useCallback(
    async (req: ReadContractRequest): Promise<ReadContractResponse> => {
      return runPortalAction("readContract", () =>
        walletRouter.getAdapter(req.chainId).readContract(req),
      );
    },
    [],
  );

  return { readContract, isLoading, error };
}

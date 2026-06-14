"use client";

import { useCallback, useState } from "react";
import { walletRouter } from "@/adapters/WalletRouter";
import { runPortalAction } from "@/hooks/runPortalAction";
import {
  usePortalError,
  usePortalLoading,
  usePortalSession,
} from "@/lib/store";
import type { WalletInfo } from "@/types/wallet";

export function useWalletInfo() {
  const isLoading = usePortalLoading("getWalletInfo");
  const error = usePortalError();
  const session = usePortalSession();
  const [walletInfo, setWalletInfo] = useState<WalletInfo | null>(null);

  const getWalletInfo = useCallback(async (): Promise<WalletInfo> => {
    const info = await runPortalAction("getWalletInfo", () =>
      walletRouter.getCurrentAdapter().getWalletInfo(),
    );
    setWalletInfo(info);
    return info;
  }, []);

  return {
    getWalletInfo,
    walletInfo,
    session,
    isLoading,
    error,
  };
}

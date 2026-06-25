"use client";

import { useEffect } from "react";
import { useAgwBridge } from "./bridges/useAgwBridge";
import { signalBridgeReady } from "@/portal-bundle/providerReady";

export function AGWBridgeController() {
  useEffect(() => {
    signalBridgeReady();
  }, []);

  useAgwBridge();
  return null;
}

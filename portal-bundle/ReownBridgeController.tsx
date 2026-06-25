"use client";

import { useEffect } from "react";
import { useReownBridge } from "./bridges/useReownBridge";
import { signalBridgeReady } from "@/portal-bundle/providerReady";

export function ReownBridgeController() {
  useEffect(() => {
    signalBridgeReady();
  }, []);

  useReownBridge();
  return null;
}

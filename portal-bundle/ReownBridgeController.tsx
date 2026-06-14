"use client";

import { useEffect } from "react";
import { initBundleAppKit } from "@/portal-bundle/config/appkit-bundle";
import { useReownBridge } from "./bridges/useReownBridge";

export function ReownBridgeController() {
  useEffect(() => {
    initBundleAppKit();
  }, []);

  useReownBridge();
  return null;
}

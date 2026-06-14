"use client";

import { useAgwBridge } from "./bridges/useAgwBridge";

export function AGWBridgeController() {
  useAgwBridge();
  return null;
}

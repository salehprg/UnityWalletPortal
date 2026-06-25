let readyResolver: (() => void) | null = null;

export function waitForBridgeReady(): Promise<void> {
  return new Promise((resolve) => {
    readyResolver = resolve;
  });
}

export function signalBridgeReady(): void {
  readyResolver?.();
  readyResolver = null;
}

'use client';

import { useState, useEffect, useRef } from 'react';
import { WagmiProvider, cookieToInitialState } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { reconnect } from '@wagmi/core';
import { wagmiConfig } from '@/config/wagmi';
import { initAppKit } from '@/config/appkit';
import { unityBridgeManager } from '@/bridge/UnityBridgeManager';
import { restoreSession } from '@/lib/session';

interface ProvidersProps {
  children: React.ReactNode;
  cookies?: string | null;
}

export function Providers({ children, cookies }: ProvidersProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 60_000, retry: 1 },
        },
      }),
  );

  const initialState = cookieToInitialState(wagmiConfig, cookies);
  const bootstrapped = useRef(false);

  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;

    initAppKit();
    unityBridgeManager.init();
    restoreSession(() => reconnect(wagmiConfig).then(() => {})).catch(() => {
      // session restore failure is non-fatal; store already records the error
    });

    return () => {
      unityBridgeManager.destroy();
    };
  }, []);

  return (
    <WagmiProvider config={wagmiConfig} initialState={initialState}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
}

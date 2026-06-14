'use client';

import { useEffect, useState, useCallback } from 'react';
import { useConnectWallet } from '@/hooks/useConnectWallet';
import { useWalletInfo } from '@/hooks/useWalletInfo';
import { usePortalStore } from '@/lib/store';
import { unityBridgeManager } from '@/bridge/UnityBridgeManager';
import type { BridgeResponse } from '@/bridge/messageTypes';

function StatusDot({ active }: { active: boolean }) {
  return (
    <span
      className={[
        'inline-block h-2.5 w-2.5 rounded-full',
        active
          ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]'
          : 'bg-zinc-600',
      ].join(' ')}
    />
  );
}

function Badge({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-zinc-500 text-xs">{label}</span>
      <span className="text-xs font-mono text-zinc-200 truncate max-w-[260px]">{value}</span>
    </div>
  );
}

export default function PortalPage() {
  const {
    connect,
    disconnect,
    isConnected,
    session,
    isConnecting,
    isDisconnecting,
  } = useConnectWallet();
  const { getWalletInfo, walletInfo } = useWalletInfo();
  const { loading, lastError } = usePortalStore();

  const [bridgeActive, setBridgeActive] = useState(false);
  const [eventLog, setEventLog] = useState<BridgeResponse[]>([]);
  const [messageCount, setMessageCount] = useState(0);

  useEffect(() => {
    setBridgeActive(unityBridgeManager.isInitialized());
  }, []);

  // Track incoming postMessages for display (no interference with bridge processing)
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (
        e.data &&
        typeof e.data === 'object' &&
        'action' in e.data &&
        'requestId' in e.data
      ) {
        setMessageCount((n) => n + 1);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  // Patch sendResponse to capture outgoing events for the log
  useEffect(() => {
    const original = unityBridgeManager.sendResponse.bind(unityBridgeManager);
    unityBridgeManager.sendResponse = (response, targetOrigin) => {
      setEventLog((prev) => [response as BridgeResponse, ...prev].slice(0, 20));
      original(response, targetOrigin);
    };
    return () => {
      unityBridgeManager.sendResponse = original;
    };
  }, []);

  const anyLoading = Object.values(loading).some(Boolean);

  const handleConnect = useCallback(async () => {
    try {
      await connect();
    } catch {
      // error is recorded in store
    }
  }, [connect]);

  const handleDisconnect = useCallback(async () => {
    try {
      await disconnect();
    } catch {
      // error is recorded in store
    }
  }, [disconnect]);

  const handleRefresh = useCallback(async () => {
    try {
      await getWalletInfo();
    } catch {
      // error is recorded in store
    }
  }, [getWalletInfo]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center p-6 font-mono">
      <div className="w-full max-w-md space-y-5">

        {/* Header */}
        <div className="flex items-center gap-2.5">
          <StatusDot active={bridgeActive} />
          <h1 className="text-xs font-semibold tracking-[0.2em] uppercase text-zinc-400">
            Neuroverse · Wallet Portal
          </h1>
          {messageCount > 0 && (
            <span className="ml-auto text-xs text-zinc-600">
              {messageCount} msg{messageCount !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {/* Bridge status */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 flex items-center justify-between">
          <span className="text-xs text-zinc-500">Bridge</span>
          <span className={`text-xs ${bridgeActive ? 'text-emerald-400' : 'text-zinc-600'}`}>
            {bridgeActive ? 'Listening' : 'Inactive'}
          </span>
        </div>

        {/* Wallet status */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-500 uppercase tracking-wider">Wallet</span>
            <StatusDot active={isConnected} />
          </div>

          {isConnected && (session || walletInfo) ? (
            <div className="space-y-1.5">
              <Badge
                label="Address"
                value={(walletInfo?.address ?? session?.address) as string}
              />
              <Badge
                label="Chain ID"
                value={String(walletInfo?.chainId ?? session?.chainId)}
              />
              <Badge
                label="Adapter"
                value={walletInfo?.adapter ?? session?.adapter ?? '—'}
              />
              {walletInfo?.connectorName && (
                <Badge label="Connector" value={walletInfo.connectorName} />
              )}
            </div>
          ) : (
            <p className="text-xs text-zinc-600">Not connected</p>
          )}

          <div className="flex gap-2 pt-1">
            <button
              onClick={handleConnect}
              disabled={isConnecting || isConnected}
              className="flex-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 disabled:cursor-not-allowed px-3 py-2 text-xs font-semibold transition-colors"
            >
              {isConnecting ? 'Connecting…' : 'Connect'}
            </button>
            <button
              onClick={handleDisconnect}
              disabled={isDisconnecting || !isConnected}
              className="flex-1 rounded-lg border border-zinc-700 hover:border-zinc-500 disabled:opacity-30 disabled:cursor-not-allowed px-3 py-2 text-xs font-semibold transition-colors"
            >
              {isDisconnecting ? 'Disconnecting…' : 'Disconnect'}
            </button>
            <button
              onClick={handleRefresh}
              disabled={!isConnected}
              className="rounded-lg border border-zinc-700 hover:border-zinc-500 disabled:opacity-30 disabled:cursor-not-allowed px-3 py-2 text-xs font-semibold transition-colors"
            >
              ↺
            </button>
          </div>
        </div>

        {/* Loading */}
        {anyLoading && (
          <div className="flex items-center gap-2 text-xs text-amber-400">
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            Processing…
          </div>
        )}

        {/* Error */}
        {lastError && (
          <div className="rounded-xl border border-red-800/60 bg-red-950/30 p-4 space-y-1">
            <p className="text-xs font-semibold text-red-400">
              Error · {lastError.code}
            </p>
            <p className="text-xs text-red-300">{lastError.message}</p>
          </div>
        )}

        {/* Event log */}
        {eventLog.length > 0 && (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-2">
            <p className="text-xs text-zinc-500 uppercase tracking-wider">
              Bridge Events
            </p>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {eventLog.map((ev, i) => (
                <div
                  key={`${ev.requestId}-${i}`}
                  className="rounded-lg bg-zinc-950 p-2.5 space-y-1"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-semibold ${ev.success ? 'text-emerald-400' : 'text-red-400'}`}
                    >
                      {ev.event}
                    </span>
                    <span className="text-zinc-600 text-xs ml-auto truncate max-w-[140px]">
                      #{ev.requestId}
                    </span>
                  </div>
                  <pre className="text-[10px] text-zinc-400 whitespace-pre-wrap break-all">
                    {JSON.stringify(ev.payload, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="text-center text-[10px] text-zinc-700">
          Embeddable as iframe or popup · postMessage bridge active
        </p>
      </div>
    </div>
  );
}

'use client';

import { useState, useCallback } from 'react';
import { useConnectWallet } from '@/hooks/useConnectWallet';
import { useSendTransaction } from '@/hooks/useSendTransaction';
import { useSignMessage } from '@/hooks/useSignMessage';
import { useReadContract } from '@/hooks/useReadContract';
import { useWalletInfo } from '@/hooks/useWalletInfo';
import { usePortalStore } from '@/lib/store';
import { walletRouter } from '@/adapters/WalletRouter';
import { runPortalAction } from '@/hooks/runPortalAction';
import type { SupportedChainId } from '@/types/wallet';

type ActionTab =
  | 'connect'
  | 'disconnect'
  | 'signMessage'
  | 'sendTransaction'
  | 'readContract'
  | 'switchChain'
  | 'getWalletInfo'
  | 'getTokenBalances';

const TABS: { id: ActionTab; label: string }[] = [
  { id: 'connect', label: 'Connect' },
  { id: 'disconnect', label: 'Disconnect' },
  { id: 'signMessage', label: 'Sign' },
  { id: 'sendTransaction', label: 'Send Tx' },
  { id: 'readContract', label: 'Read' },
  { id: 'switchChain', label: 'Switch' },
  { id: 'getWalletInfo', label: 'Info' },
  { id: 'getTokenBalances', label: 'Balances' },
];

const DEFAULTS: Record<ActionTab, string> = {
  connect: JSON.stringify({ chainId: 1 }, null, 2),
  disconnect: '{}',
  signMessage: JSON.stringify({ message: 'Hello Neuroverse', chainId: 1 }, null, 2),
  sendTransaction: JSON.stringify(
    {
      to: '0x0000000000000000000000000000000000000000',
      value: '1000000000000000',
      chainId: 1,
    },
    null,
    2,
  ),
  readContract: JSON.stringify(
    {
      address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
      abi: [
        {
          inputs: [{ name: 'account', type: 'address' }],
          name: 'balanceOf',
          outputs: [{ name: '', type: 'uint256' }],
          stateMutability: 'view',
          type: 'function',
        },
      ],
      functionName: 'balanceOf',
      args: ['0x0000000000000000000000000000000000000000'],
      chainId: 1,
    },
    null,
    2,
  ),
  switchChain: JSON.stringify({ chainId: 137 }, null, 2),
  getWalletInfo: '{}',
  getTokenBalances: JSON.stringify({ chainId: 1 }, null, 2),
};

function ResultBox({ result, error }: { result: unknown; error: string | null }) {
  if (!result && !error) return null;
  if (error) {
    return (
      <div className="rounded-lg border border-red-800/60 bg-red-950/20 p-3">
        <p className="text-xs font-semibold text-red-400 mb-1">Error</p>
        <pre className="text-[11px] text-red-300 whitespace-pre-wrap break-all">{error}</pre>
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-emerald-800/50 bg-emerald-950/20 p-3">
      <p className="text-xs font-semibold text-emerald-400 mb-1">Result</p>
      <pre className="text-[11px] text-emerald-300 whitespace-pre-wrap break-all">
        {JSON.stringify(result, null, 2)}
      </pre>
    </div>
  );
}

export default function DebugPage() {
  const [activeTab, setActiveTab] = useState<ActionTab>('connect');
  const [payloads, setPayloads] = useState<Record<ActionTab, string>>(DEFAULTS);
  const [results, setResults] = useState<Partial<Record<ActionTab, unknown>>>({});
  const [errors, setErrors] = useState<Partial<Record<ActionTab, string>>>({});
  const [running, setRunning] = useState<Partial<Record<ActionTab, boolean>>>({});

  const { connect, disconnect, session, isConnected } = useConnectWallet();
  const { sendTransaction } = useSendTransaction();
  const { signMessage } = useSignMessage();
  const { readContract } = useReadContract();
  const { getWalletInfo } = useWalletInfo();
  const { loading, lastError } = usePortalStore();

  const setPayload = (tab: ActionTab, val: string) =>
    setPayloads((prev) => ({ ...prev, [tab]: val }));

  const run = useCallback(
    async (tab: ActionTab) => {
      setErrors((prev) => ({ ...prev, [tab]: undefined }));
      setResults((prev) => ({ ...prev, [tab]: undefined }));
      setRunning((prev) => ({ ...prev, [tab]: true }));

      let parsed: unknown;
      try {
        parsed = JSON.parse(payloads[tab] || '{}');
      } catch {
        setErrors((prev) => ({ ...prev, [tab]: 'Invalid JSON payload' }));
        setRunning((prev) => ({ ...prev, [tab]: false }));
        return;
      }

      try {
        let result: unknown;

        switch (tab) {
          case 'connect': {
            const p = parsed as { chainId?: SupportedChainId };
            result = await connect(p);
            break;
          }
          case 'disconnect': {
            result = await disconnect();
            break;
          }
          case 'signMessage': {
            const p = parsed as { message: string; chainId?: SupportedChainId };
            result = await signMessage(p);
            break;
          }
          case 'sendTransaction': {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            result = await sendTransaction(parsed as any);
            break;
          }
          case 'readContract': {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            result = await readContract(parsed as any);
            break;
          }
          case 'switchChain': {
            const p = parsed as { chainId: SupportedChainId };
            result = await runPortalAction('switchChain', () =>
              walletRouter.getAdapter().switchChain(p),
            );
            break;
          }
          case 'getWalletInfo': {
            result = await getWalletInfo();
            break;
          }
          case 'getTokenBalances': {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            result = await runPortalAction('getTokenBalances', () =>
              walletRouter.getCurrentAdapter().getTokenBalances(parsed as any),
            );
            break;
          }
        }

        setResults((prev) => ({ ...prev, [tab]: result }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setErrors((prev) => ({ ...prev, [tab]: msg }));
      } finally {
        setRunning((prev) => ({ ...prev, [tab]: false }));
      }
    },
    [payloads, connect, disconnect, signMessage, sendTransaction, readContract, getWalletInfo],
  );

  const anyLoading = Object.values(loading).some(Boolean);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-mono">
      {/* Top bar */}
      <header className="border-b border-zinc-800 bg-zinc-900/80 px-6 py-4 flex items-center gap-4">
        <h1 className="text-sm font-semibold tracking-widest uppercase text-zinc-300">
          Debug Console
        </h1>
        <span className="text-zinc-700">·</span>
        <span className="text-xs text-zinc-500">
          Wallet:{' '}
          <span className={isConnected ? 'text-emerald-400' : 'text-zinc-600'}>
            {isConnected && session ? `${session.address.slice(0, 6)}…${session.address.slice(-4)}` : 'disconnected'}
          </span>
        </span>
        {session && (
          <>
            <span className="text-zinc-700">·</span>
            <span className="text-xs text-zinc-500">
              Chain <span className="text-zinc-300">{session.chainId}</span>
            </span>
            <span className="text-zinc-700">·</span>
            <span className="text-xs text-zinc-500">
              Adapter <span className="text-zinc-300">{session.adapter}</span>
            </span>
          </>
        )}
        {anyLoading && (
          <span className="ml-auto flex items-center gap-1.5 text-xs text-amber-400">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
            Running…
          </span>
        )}
        {lastError && !anyLoading && (
          <span className="ml-auto text-xs text-red-400 truncate max-w-xs">
            {lastError.code}: {lastError.message}
          </span>
        )}
      </header>

      <div className="flex h-[calc(100vh-57px)]">
        {/* Sidebar tabs */}
        <nav className="w-36 border-r border-zinc-800 bg-zinc-900/40 flex flex-col py-3 gap-0.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={[
                'text-left px-4 py-2 text-xs transition-colors',
                activeTab === t.id
                  ? 'bg-indigo-600/20 text-indigo-300 border-r-2 border-indigo-500'
                  : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50',
                errors[t.id] ? 'after:content-["·"] after:text-red-400 after:ml-1' : '',
                results[t.id] ? 'after:content-["·"] after:text-emerald-400 after:ml-1' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {t.label}
              {running[t.id] && (
                <span className="ml-1 text-amber-400">…</span>
              )}
            </button>
          ))}
        </nav>

        {/* Main panel */}
        <main className="flex-1 flex flex-col gap-4 p-6 overflow-y-auto">
          <div className="space-y-1">
            <label className="text-xs text-zinc-500 uppercase tracking-wider">
              {activeTab} · payload
            </label>
            <textarea
              value={payloads[activeTab]}
              onChange={(e) => setPayload(activeTab, e.target.value)}
              rows={10}
              spellCheck={false}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 p-3 text-xs text-zinc-200 font-mono resize-none focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          <button
            onClick={() => run(activeTab)}
            disabled={running[activeTab]}
            className="self-start rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed px-5 py-2 text-xs font-semibold transition-colors"
          >
            {running[activeTab] ? 'Running…' : `Run ${activeTab}`}
          </button>

          <ResultBox
            result={results[activeTab]}
            error={errors[activeTab] ?? null}
          />

          {/* Bridge simulator */}
          <BridgeSimulator />
        </main>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// Bridge simulator: fire raw postMessage at this window to test the full bridge
// ──────────────────────────────────────────────────────────────────────────────

const SIM_DEFAULT = JSON.stringify(
  {
    action: 'getWalletInfo',
    requestId: 'sim-001',
    payload: {},
  },
  null,
  2,
);

function BridgeSimulator() {
  const [raw, setRaw] = useState(SIM_DEFAULT);
  const [responses, setResponses] = useState<string[]>([]);
  const [simError, setSimError] = useState<string | null>(null);

  const fire = useCallback(() => {
    setSimError(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      setSimError('Invalid JSON');
      return;
    }

    const handler = (e: MessageEvent) => {
      if (
        e.data &&
        typeof e.data === 'object' &&
        'event' in e.data &&
        'requestId' in e.data
      ) {
        setResponses((prev) =>
          [JSON.stringify(e.data, null, 2), ...prev].slice(0, 10),
        );
        window.removeEventListener('message', handler);
      }
    };
    window.addEventListener('message', handler);

    // Post to self — the bridge listener in Providers will pick it up
    window.postMessage(parsed, window.location.origin);
  }, [raw]);

  return (
    <details className="rounded-xl border border-zinc-800 overflow-hidden">
      <summary className="px-4 py-3 text-xs text-zinc-500 uppercase tracking-wider cursor-pointer hover:text-zinc-300 bg-zinc-900/60 select-none">
        Bridge Simulator (postMessage)
      </summary>
      <div className="p-4 space-y-3">
        <textarea
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          rows={6}
          spellCheck={false}
          className="w-full rounded-lg border border-zinc-700 bg-zinc-900 p-3 text-xs text-zinc-200 font-mono resize-none focus:outline-none focus:border-indigo-500 transition-colors"
        />
        {simError && (
          <p className="text-xs text-red-400">{simError}</p>
        )}
        <button
          onClick={fire}
          className="rounded-lg bg-zinc-700 hover:bg-zinc-600 px-4 py-2 text-xs font-semibold transition-colors"
        >
          Fire postMessage
        </button>
        {responses.length > 0 && (
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {responses.map((r, i) => (
              <pre
                key={i}
                className="text-[10px] text-zinc-400 bg-zinc-950 rounded p-2 whitespace-pre-wrap break-all"
              >
                {r}
              </pre>
            ))}
          </div>
        )}
      </div>
    </details>
  );
}

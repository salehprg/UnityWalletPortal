import Link from 'next/link';

export default function Home() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center p-8 font-mono">
      <div className="w-full max-w-sm space-y-10 text-center">

        {/* Logo / title */}
        <div className="space-y-2">
          <div className="flex justify-center">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600/20 border border-indigo-600/40 text-2xl">
              ⬡
            </span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-100">
            Neuroverse Wallet Portal
          </h1>
          <p className="text-xs text-zinc-500 leading-relaxed">
            postMessage bridge · Wagmi v2 · Abstract&nbsp;&amp;&nbsp;Reown
          </p>
        </div>

        {/* Nav cards */}
        <div className="grid grid-cols-1 gap-3">
          <Link
            href="/portal"
            className="group rounded-xl border border-zinc-800 bg-zinc-900/60 hover:border-indigo-600/60 hover:bg-indigo-950/20 p-5 text-left transition-colors"
          >
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-zinc-100 group-hover:text-indigo-300 transition-colors">
                  /portal
                </p>
                <p className="text-xs text-zinc-500">
                  Embeddable wallet UI · iframe / popup
                </p>
              </div>
              <span className="text-zinc-600 group-hover:text-indigo-400 transition-colors text-lg">→</span>
            </div>
          </Link>

          <Link
            href="/debug"
            className="group rounded-xl border border-zinc-800 bg-zinc-900/60 hover:border-zinc-600 hover:bg-zinc-900 p-5 text-left transition-colors"
          >
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-zinc-100 group-hover:text-zinc-200 transition-colors">
                  /debug
                </p>
                <p className="text-xs text-zinc-500">
                  Manual controls · invoke every bridge action
                </p>
              </div>
              <span className="text-zinc-600 group-hover:text-zinc-400 transition-colors text-lg">→</span>
            </div>
          </Link>
        </div>

        {/* Footer */}
        <p className="text-[10px] text-zinc-700">
          Bridge actions: connectWallet · sendTransaction · signMessage · readContract · switchChain · getWalletInfo · getTokenBalances
        </p>
      </div>
    </div>
  );
}

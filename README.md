# Neuroverse Wallet Portal

Production-ready wallet portal for Unity WebGL games. Unity never talks to wallets directly — it communicates with this portal over `window.postMessage`, and the portal handles all wallet operations.

## Architecture

- **Wagmi + viem** — shared wallet core
- **Reown AppKit** — connection and operations on non-Abstract chains
- **Abstract Global Wallet SDK** — connection and operations on Abstract (`chainId === 2741`)
- **WalletRouter** — selects the correct adapter by `chainId`

### Supported chains

| Chain    | chainId |
| -------- | ------- |
| Abstract | 2741    |
| Ethereum | 1       |
| Polygon  | 137     |
| Base     | 8453    |
| Arbitrum | 42161   |
| BNB      | 56      |

### Routing rule

- `chainId === 2741` → Abstract Global Wallet adapter
- `chainId !== 2741` → Reown AppKit adapter

## Getting started

### Prerequisites

- Node.js 20+
- A [Reown Cloud](https://cloud.reown.com) project ID (for EVM chains other than Abstract)

### Install

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open:

- `http://localhost:3000` — landing page
- `http://localhost:3000/portal` — Unity bridge listener (iframe or popup)
- `http://localhost:3000/debug` — manual bridge testing UI

### Environment variables

| Variable | Required | Description |
| -------- | -------- | ----------- |
| `NEXT_PUBLIC_REOWN_PROJECT_ID` | Yes (non-Abstract) | Reown AppKit project ID |
| `NEXT_PUBLIC_PORTAL_ALLOWED_ORIGINS` | Yes | Comma-separated Unity/game origins allowed to `postMessage` the portal |
| `NEXT_PUBLIC_RPC_*` | No | Optional custom RPC URLs per chain |

## Unity integration

### Modes

1. **Iframe** — embed `/portal` in a hidden iframe inside the Unity WebGL page
2. **Popup** — open `/portal` in a popup window; the portal replies via `window.opener`

### Message format

**Incoming (Unity → Portal):**

```json
{
  "action": "connectWallet",
  "requestId": "req-001",
  "payload": { "chainId": 8453 }
}
```

**Outgoing (Portal → Unity):**

```json
{
  "event": "walletConnected",
  "requestId": "req-001",
  "success": true,
  "payload": {
    "address": "0x...",
    "chainId": 8453,
    "adapter": "reown",
    "isConnected": true
  }
}
```

### Supported actions

| Action | Payload | Success event |
| ------ | ------- | ------------- |
| `connectWallet` | `{ chainId?: number }` | `walletConnected` |
| `disconnectWallet` | `{}` | `walletDisconnected` |
| `sendTransaction` | `{ to, value?, data?, chainId?, ... }` | `transactionCompleted` |
| `readContract` | `{ address, abi, functionName, args?, chainId? }` | `contractRead` |
| `signMessage` | `{ message, chainId? }` | `messageSigned` |
| `switchChain` | `{ chainId }` | `chainSwitched` |
| `getWalletInfo` | `{}` | `walletInfo` |
| `getTokenBalances` | `{ chainId?, tokenAddresses? }` | `balances` |

Failed transactions emit `transactionFailed` with `success: false`.

### Unity C# example (iframe)

```csharp
// Send
var msg = new BridgeMessage {
  action = "connectWallet",
  requestId = Guid.NewGuid().ToString(),
  payload = new { chainId = 2741 }
};
iframe.contentWindow.postMessage(JSON.stringify(msg), "https://portal.example.com");

// Listen
window.addEventListener("message", (event) => {
  if (event.origin !== "https://portal.example.com") return;
  var response = JsonUtility.FromJson<BridgeResponse>(event.data);
});
```

## Session persistence

When a wallet connects, the portal stores `{ address, chainId, adapter }` in `localStorage`. On page refresh, the session is restored automatically via Wagmi reconnect (wired in `context/Providers.tsx`).

## Project structure

```
wallet-portal/
├── adapters/          # IWalletAdapter, Abstract, Reown, WalletRouter
├── app/
│   ├── portal/        # Unity bridge page
│   └── debug/         # Manual testing page
├── bridge/            # UnityBridgeManager, message types
├── config/            # chains, wagmi, appkit
├── context/           # React providers
├── hooks/             # useConnectWallet, useSendTransaction, ...
├── lib/               # schemas, errors, store, session
└── types/             # wallet request/response types
```

## Scripts

```bash
npm run dev      # Start development server
npm run build    # Production build
npm run start    # Start production server
npm run lint     # ESLint
```

## Security notes

- Always validate `event.origin` on both Unity and portal sides
- Set `NEXT_PUBLIC_PORTAL_ALLOWED_ORIGINS` to your game domains only
- Never expose private keys — all signing happens in the user's wallet

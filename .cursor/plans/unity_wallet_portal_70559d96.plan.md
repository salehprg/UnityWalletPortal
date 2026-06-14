---
name: Unity Wallet Portal
overview: Build a production-ready Next.js 16 wallet portal that brokers all wallet operations for a Unity WebGL game via a postMessage bridge, using Wagmi as the shared core with Reown AppKit (chainId != 2741) and the Abstract Global Wallet SDK (chainId == 2741), selected automatically by a WalletRouter.
todos:
  - id: deps
    content: "[composer-2.5-fast] Add dependencies (wagmi, viem, react-query, reown appkit + wagmi adapter, agw-react/client, zod) to package.json and install"
    status: pending
  - id: types
    content: "[composer-2.5] Create types/wallet.ts and bridge/messageTypes.ts strongly typed interfaces and action/event enums"
    status: pending
  - id: schemas
    content: "[composer-2.5] Create lib/schemas.ts (Zod) and lib/errors.ts for validation and global error handling"
    status: pending
  - id: config
    content: "[gpt-5.3-codex] Create config/chains.ts, config/wagmi.ts (shared config + AGW connector), config/appkit.ts (createAppKit)"
    status: completed
  - id: adapters
    content: "[gpt-5.3-codex] Create IWalletAdapter, AbstractWalletAdapter, ReownWalletAdapter, WalletRouter"
    status: completed
  - id: state
    content: "[composer-2.5] Create lib/store.ts (loading state) and lib/session.ts (persistence + restore)"
    status: pending
  - id: bridge
    content: "[gpt-5.3-codex] Create bridge/UnityBridgeManager.ts singleton with postMessage, origin validation, dispatch, outgoing events, iframe+popup support"
    status: completed
  - id: hooks
    content: "[composer-2.5] Create reusable hooks: useConnectWallet, useSendTransaction, useSignMessage, useReadContract, useWalletInfo"
    status: pending
  - id: providers-pages
    content: "[claude-4.6-sonnet-medium-thinking] Create context/Providers.tsx, update app/layout.tsx, create /portal and /debug pages and landing"
    status: pending
  - id: project-files
    content: "[composer-2.5-fast] Add .env.example, next.config.ts iframe headers, and README.md"
    status: pending
  - id: verify
    content: "[gpt-5.3-codex] Run npm install, npm run build and lint; fix any type/compile errors"
    status: pending
isProject: false
---

## Unity Wallet Portal

### Tech decisions (chosen autonomously)

- Single shared Wagmi v2 config + viem + `@tanstack/react-query` as the common core. Both connection backends register as connectors in this one config, so `@wagmi/core` actions (`signMessage`, `sendTransaction`, `readContract`, `switchChain`, `getAccount`, `getBalance`) are identical across adapters.
- Connection backends:
  - Abstract (2741): `@abstract-foundation/agw-react` `abstractWalletConnector()` + `@abstract-foundation/agw-client`.
  - All other chains: Reown AppKit `WagmiAdapter` + `createAppKit` modal.
- Supported chains from `@reown/appkit/networks` / `viem/chains`: `abstract` (2741), `mainnet` (1), `polygon` (137), `base` (8453), `arbitrum` (42161), `bsc` (56).
- Token balances: native via `getBalance` + ERC-20 `balanceOf` multicall over a curated per-chain token list in config (no external API key required).
- Lightweight loading/session store via React `useSyncExternalStore` (no extra state dependency).
- Reown project id and allowed Unity origins via env vars; documented in README and `.env.example`.

### Model strategy (cost-effective, no Opus 4.8)

Goal: spend cheap models on boilerplate, reserve a strong-but-cheaper reasoning model only for the SDK-integration and bridge logic. Opus 4.8 is not needed anywhere.

Tier guide (cheapest to priciest of the ones used here): `composer-2.5-fast` < `composer-2.5` < `gpt-5.3-codex` < `claude-4.6-sonnet-medium-thinking`.

- Cheap / mechanical (`composer-2.5-fast`): `deps`, `project-files`. Pure config/boilerplate, README, env file.
- Standard (`composer-2.5`): `types`, `schemas`, `state`, `hooks`. Well-specified TypeScript with clear shapes; low ambiguity.
- Reasoning-heavy (`gpt-5.3-codex`): `config`, `adapters`, `bridge`, `verify`. These touch evolving Reown/AGW APIs, the connector wiring, the postMessage protocol, and build/type debugging where correctness matters most.
- Integration glue (`claude-4.6-sonnet-medium-thinking`): `providers-pages`. Next.js 16 SSR provider ordering + cookie hydration is fiddly and benefits from careful, broad-context edits.

Cheapest viable path: if you want to minimize cost further, run everything on `composer-2.5` and only escalate `adapters` + `bridge` + `verify` to `gpt-5.3-codex` if they fail to compile. Avoid `claude-opus-4-8-thinking-high` entirely.

### Dependencies to add

`wagmi viem @tanstack/react-query @reown/appkit @reown/appkit-adapter-wagmi @abstract-foundation/agw-react @abstract-foundation/agw-client zod`

### Architecture

```mermaid
flowchart LR
  Unity["Unity WebGL (iframe or popup)"] -->|"postMessage {action,requestId,payload}"| Bridge
  Bridge["UnityBridgeManager (singleton)"] -->|"validate (Zod)"| Router
  Bridge -->|"postMessage {event,requestId,success,payload}"| Unity
  Router["WalletRouter (by chainId)"] -->|"2741"| AGW["AbstractWalletAdapter"]
  Router -->|"other"| Reown["ReownWalletAdapter"]
  AGW --> Core["@wagmi/core actions + viem"]
  Reown --> Core
  AGW -.connect.-> AGWSDK["AGW connector"]
  Reown -.connect.-> AppKit["Reown AppKit modal"]
```

### Files to create

Types and validation
- [types/wallet.ts](types/wallet.ts): `ConnectRequest`, `ConnectResponse`, `TransactionRequest`, `TransactionResponse`, `ReadContractRequest`, `ReadContractResponse`, `WalletInfo`, plus `SignMessageRequest/Response`, `SwitchChainRequest/Response`, `TokenBalance`, `GetBalancesResponse`.
- [lib/schemas.ts](lib/schemas.ts): Zod schemas for every incoming action payload + an envelope schema `{ action, requestId, payload }`.
- [lib/errors.ts](lib/errors.ts): `PortalError` class, error codes enum, `toErrorPayload()` normalizer.

Config
- [config/chains.ts](config/chains.ts): `SUPPORTED_CHAINS`, `ABSTRACT_CHAIN_ID = 2741`, chain metadata, per-chain ERC-20 token lists.
- [config/wagmi.ts](config/wagmi.ts): `WagmiAdapter` over all 6 networks with `cookieStorage`/`ssr: true`, AGW `abstractWalletConnector()` added to the adapter connectors; exports the shared `wagmiConfig`, `networks`, `projectId`.
- [config/appkit.ts](config/appkit.ts): `createAppKit({ adapters:[wagmiAdapter], networks, projectId, metadata })` initialized at module scope (client only).

Adapters
- [adapters/IWalletAdapter.ts](adapters/IWalletAdapter.ts): interface — `connect`, `disconnect`, `signMessage`, `sendTransaction`, `readContract`, `switchChain`, `getWalletInfo`, `getTokenBalances`.
- [adapters/AbstractWalletAdapter.ts](adapters/AbstractWalletAdapter.ts): connect via AGW connector; ops via `@wagmi/core`.
- [adapters/ReownWalletAdapter.ts](adapters/ReownWalletAdapter.ts): connect via AppKit modal; ops via `@wagmi/core`.
- [adapters/WalletRouter.ts](adapters/WalletRouter.ts): `getAdapter(chainId)` returns Abstract adapter when `chainId === 2741`, else Reown; also resolves adapter from currently connected chain.

Bridge layer
- [bridge/messageTypes.ts](bridge/messageTypes.ts): incoming `Action` and outgoing `Event` enums + envelope/response types.
- [bridge/UnityBridgeManager.ts](bridge/UnityBridgeManager.ts): singleton; attaches `message` listener, validates origin + payload, dispatches to the router, emits outgoing events; supports both popup (`window.opener`) and iframe (`window.parent`) targets; tracks `requestId` correlation; integrates loading/session/error handling.

State, session, hooks
- [lib/store.ts](lib/store.ts): tiny external store (loading flags + last error + connection snapshot) consumed via `useSyncExternalStore`.
- [lib/session.ts](lib/session.ts): persist `{ address, chainId, adapter }` to `localStorage`; `restoreSession()` reconnects on load via wagmi reconnect.
- [hooks/useConnectWallet.ts](hooks/useConnectWallet.ts), [hooks/useSendTransaction.ts](hooks/useSendTransaction.ts), [hooks/useSignMessage.ts](hooks/useSignMessage.ts), [hooks/useReadContract.ts](hooks/useReadContract.ts), [hooks/useWalletInfo.ts](hooks/useWalletInfo.ts): thin React wrappers over the router + store.

Providers and pages
- [context/Providers.tsx](context/Providers.tsx) (`'use client'`): `WagmiProvider` + `QueryClientProvider` with `cookieToInitialState`, AppKit init import, bridge bootstrap + session restore.
- [app/layout.tsx](app/layout.tsx): wrap children with `Providers`, pass cookies from `headers()`.
- [app/portal/page.tsx](app/portal/page.tsx): mounts the bridge, auto-listens for Unity messages, minimal status UI; works embedded or as popup.
- [app/debug/page.tsx](app/debug/page.tsx): manual controls + JSON inputs to invoke every bridge action without Unity and view responses/events.
- [app/page.tsx](app/page.tsx): simple landing linking to `/portal` and `/debug`.

Project files
- [package.json](package.json): add dependencies above.
- [.env.example](.env.example): `NEXT_PUBLIC_REOWN_PROJECT_ID`, `NEXT_PUBLIC_PORTAL_ALLOWED_ORIGINS`, optional RPC overrides.
- [next.config.ts](next.config.ts): headers to permit iframe embedding for the portal (frame-ancestors / remove X-Frame-Options for `/portal`), webpack `externals` for WalletConnect optional deps if needed.
- [README.md](README.md): architecture, setup, env vars, Unity message contract (actions/events + examples), iframe vs popup usage, debug page guide.

### Bridge message contract

- Incoming: `{ action, requestId, payload }` where `action` is one of `connectWallet | disconnectWallet | sendTransaction | readContract | signMessage | switchChain | getWalletInfo | getTokenBalances`.
- Outgoing: `{ event, requestId, success, payload }` where `event` is one of `walletConnected | walletDisconnected | transactionCompleted | transactionFailed | messageSigned | contractRead | chainSwitched | walletInfo | balances`.
- Every incoming payload validated with Zod before dispatch; failures return the matching `*Failed`/error event with the same `requestId`.

### Verification

Run `npm install` then `npm run build` (and `npm run lint`) to confirm the whole portal type-checks and compiles with no TODOs.
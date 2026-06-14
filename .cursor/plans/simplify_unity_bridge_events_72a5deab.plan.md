---
name: Simplify Unity Bridge Events
overview: Simplify WalletManager.cs to use single typed events per operation (no Success/Rejected split), and strip WalletBridge.jslib down to a thin UTF8 shim that delegates to window.unityWalletBridge which is set up by the HTML template.
todos:
  - id: walletmanager-simplify
    content: "WalletManager.cs: replace paired Success/Rejected events with single typed OnXCompleted events, remove InitWalletBridge DllImport and Awake call, simplify all receiver methods"
    status: in_progress
  - id: jslib-thin
    content: "WalletBridge.jslib: remove InitWalletBridge entirely, reduce each exported function to a single UTF8ToString + window.unityWalletBridge delegate"
    status: pending
isProject: false
---

# Simplify Unity Bridge Events

## 1. `WalletManager.cs` — single event per operation

Remove all paired `OnXSuccess` / `OnXRejected` events and the duplicate raw-string `OnXResult` events. Replace with one typed event per operation. Callers check `result.rejected`.

**Remove entirely (lines 129–158):**
```csharp
// Remove all of these:
public static event Action<ConnectResult> OnConnectSuccess;
public static event Action<ConnectResult> OnConnectRejected;
// ... all paired events ...
public static event Action<string> OnSignMessageResult;
public static event Action<string> OnSendTransactionResult;
// ... all raw string result events ...
```

**Keep only:**
```csharp
// Lifecycle callbacks (fired by HTML template via SendMessage)
public static event Action<string> OnConnected;
public static event Action<string> OnSigned;
public static event Action           OnDisconnected;
public static event Action<string> OnError;
public static event Action<string> OnAccountChanged;
public static event Action<string> OnChainChanged;

// One typed event per operation
public static event Action<ConnectResult>              OnConnectCompleted;
public static event Action<DisconnectResult>           OnDisconnectCompleted;
public static event Action<SignMessageResult>          OnSignMessageCompleted;
public static event Action<TransactionResult>          OnSendTransactionCompleted;
public static event Action<WriteContractResult>        OnWriteContractCompleted;
public static event Action<SendRawTransactionResult>   OnSendRawTransactionCompleted;
public static event Action<SwitchChainResult>          OnSwitchChainCompleted;
public static event Action<WalletInfoResult>           OnWalletInfoCompleted;
public static event Action<string>                     OnTokenBalancesCompleted;
public static event Action<string>                     OnReadContractCompleted;
```

**Simplify each `OnXCompleted` receiver method** — remove the early branch, just deserialize and fire the single event. `OnError` is also fired when `rejected` is true so existing error handlers keep working:

```csharp
public void OnSendTransactionCompleted(string jsonResult)
{
    var result = JsonUtility.FromJson<TransactionResult>(jsonResult);
    if (result == null) { OnError?.Invoke("Invalid transaction result."); return; }
    if (result.rejected) OnError?.Invoke(result.error ?? "Transaction rejected.");
    else if (!string.IsNullOrEmpty(result.hash)) OnSigned?.Invoke(result.hash);
    OnSendTransactionCompleted?.Invoke(result);
}
```

Same pattern for every other operation. `OnError` still fires on rejection so any existing error listener catches it, but callers that need to distinguish accept vs reject can check `result.rejected` in the single typed event.

**Remove `InitWalletBridge` DllImport and its `Awake` call** — wiring is now the HTML template's responsibility:

```csharp
// Remove:
[DllImport("__Internal")] private static extern void InitWalletBridge(string gameObjectName);

private void Awake()
{
    DontDestroyOnLoad(gameObject);
    // Remove: InitWalletBridge(gameObject.name);
}
```

## 2. `WalletBridge.jslib` — thin UTF8 shim only

Remove `InitWalletBridge` entirely. Every exported function becomes a one-liner that delegates to `window.unityWalletBridge` (set up by the HTML template):

```javascript
mergeInto(LibraryManager.library, {
  ConnectWallet: function(chainIdPtr) {
    window.unityWalletBridge.connect(UTF8ToString(chainIdPtr));
  },
  SendTransaction: function(payloadJsonPtr) {
    window.unityWalletBridge.sendTransaction(UTF8ToString(payloadJsonPtr));
  },
  // ... same pattern for all 11 exported functions ...
});
```

No null-guards needed — the HTML template guarantees `window.unityWalletBridge` is ready before Unity starts.

## 3. HTML template contract (documentation only — not a file we own)

The HTML template must set up `window.unityWalletBridge` before `createUnityInstance()` is called, and register `WalletPortal.on*` callbacks after the instance resolves. This is already the user's responsibility in their custom template. The jslib no longer duplicates this work.

## Files changed

- [`UnityIntegration/Scripts/WalletManager.cs`](../UnityIntegration/Scripts/WalletManager.cs) — remove paired events and raw-string events, simplify receivers, remove InitWalletBridge
- [`UnityIntegration/Plugins/WebGL/WalletBridge.jslib`](../UnityIntegration/Plugins/WebGL/WalletBridge.jslib) — remove InitWalletBridge, strip each function to a single UTF8ToString delegate call

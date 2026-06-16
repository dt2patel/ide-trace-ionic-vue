# Scope: Simplify to Extension + Vite Plugin

## Goal

Reduce the project to **two usage models and nothing else**, without dramatically
changing the user experience:

1. **Browser extension** — DevTools Elements sidebar + right-click context menu.
   Reads `data-ide-trace-*` attributes off the selected DOM node, builds an editor
   URL (Antigravity or VS Code), and **POSTs it to the localhost opener server over
   HTTP**. That HTTP call is its only transport.
2. **Vite plugin** (`chrome-ide-trace/vite`) — annotates `.vue` template elements
   with `data-ide-trace-{file,line,column}` **and** ensures the localhost opener
   server is running during dev.

Removed: native-messaging transport, the "Browser"/"Native" status modes, and both
user-facing CLI commands.

## Decisions

- **Server lifecycle — Option B (internal detached spawn).** The Vite plugin keeps
  spawning the opener server as a detached child via the existing daemon
  (`src/open-server-daemon.ts` + `bin/ide-trace-open-server.js`). One shared server
  across all running apps, survives individual dev-server restarts — current UX
  preserved exactly. We only remove `chrome-ide-trace-open-server` from the published
  `bin` map; the script stays on disk as the daemon's spawn target.
- **Native messaging — clean break now.** Drop the `nativeMessaging` permission and
  delete all native code/UI in this release.

## Changes

### Deleted
- `native/` (entire dir: `ide-trace-host.js`, `ide-trace-host-launcher.c`, compiled `ide-trace-host`)
- `scripts/install-native-host.mjs`
- `bin/chrome-ide-trace.js` (the `chrome-ide-trace` CLI)
- `test/native-host.test.js`, `test/install-native-host.test.js`
- Stale artifacts: `chrome-ide-trace-0.1.0.tgz`, `release/chrome-ide-trace-0.1.0-chrome-web-store.zip`

### Edited — extension runtime
- `extension/manifest.json` — `permissions` → `["contextMenus","storage"]`; `version` → `0.2.0`.
- `extension/background.js` — remove `NATIVE_HOST` + `sendNativeMessage()`; stop threading
  `sendNativeMessage` into shared helpers; reword the context-menu warning (drop "native").
- `extension/shared/open-trace.js` — server-only:
  - `openTraceInEditor` returns `{ok:true, method:'server', url}` or `{ok:false, url, error}`.
  - `getOpenStatus` returns `{server:true}` / `{server:false, error}`.

### Edited — DevTools panel ("Browser mode" removal)
- `extension/panel.js` — single "Opened in IDE." message; `refreshOpenStatus` collapsed to
  two states (connected / offline) + transient "Checking"; delete the `status.native`
  branch and the `'Browser'` fallback; fix the catch fallback to `{server:false, error}`.
- `extension/panel.css` — rename `.status-native` → `.status-ok` (green, "connected") in both
  color schemes; remove `.status-browser`; keep `.status-pending` (amber) and `.status-error`
  (red, offline).
- `extension/panel.html` — no change (default `status-pending` "Checking" is correct).

### Edited — packaging / build
- `package.json` — remove the entire `bin` block (both commands); remove `native/*` from `files`
  (keep `bin` in `files` — still ships the spawn target); `version` → `0.2.0`.
- `package-lock.json` — mirror the `bin` removal.

### Edited — tests
- `test/open-trace.test.js` — drop the two native-fallback tests, fix the "neither available"
  assertion to check only the server error, remove unused `sendNativeMessage` stubs.
- `test/manifest-release.test.js` — permissions assertion → `["contextMenus","storage"]`.

### Edited — docs
- `README.md` — remove the native bullet (fixes "two required pieces" count) and the two
  "Optional native host" sections; fix the stale clone URL.
- `PRIVACY.md` — delete "Native Host Logging" section; fix line-18 "registered native
  messaging host" → "localhost opener server started by the Vite plugin".
- `docs/chrome-web-store.md` — drop the native-messaging fallback clause and the
  `nativeMessaging` permission justification.

### Kept unchanged
`src/vite-plugin.ts`, `src/open-server-daemon.ts`, `src/open-server.ts`, `src/editor-url.ts`,
`bin/ide-trace-open-server.js` (now internal-only), and tests `open-server.test.ts`,
`open-server-daemon.test.ts`, `vite-plugin.test.ts`, `source-url.test.js`,
`package-extension.test.js`. The `/__ide_trace/status` + `/open` endpoints and the
`chrome-ide-trace-open-server` *service* string (a runtime constant) are intact.

## Release steps
1. Apply code + manifest edits.
2. `rm -rf dist && npm run build`
3. `npm test`
4. `npm run package:extension` (regenerate the CWS zip without `nativeMessaging`)
5. Manual check in DevTools: server reachable → green "Connected"; stop dev server →
   red "Offline" (never "Browser").

## Notes / risk
- The DevTools panel has no automated tests — verify it manually (step 5).
- Source + test deletions are import-atomic: any miss fails loudly at test-collection time.

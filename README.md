# Chrome IDE Trace

Open a DOM node from a local Ionic Vue app directly in Antigravity IDE.

This repo has two parts:

- `extension/`: a local Chrome DevTools extension with an Elements sidebar and a page context-menu item.
- `src/vite-plugin.ts`: a Vite dev plugin that annotates Vue SFC template elements with the source file, line, and column.
- `native/`: a local Chrome native messaging host that opens the editor URL without repeated browser confirmation prompts.

The source lookup is explicit on purpose. Browser DOM does not reliably preserve the original Vue SFC template line by itself, especially after component compilation and Ionic custom elements. The Vite plugin adds dev-only `data-ide-trace-*` attributes, and the Chrome extension reads those attributes from the selected node or nearest traced ancestor.

## Install

```bash
npm install -D chrome-ide-trace
```

For local package development from this repository:

```bash
cd /Users/adityapatel/Documents/GitHub/chrome-ide-trace
npm install
npm run build
```

## Add the Vite plugin to an Ionic Vue app

Add `ideTraceVue()` before Vue's plugin in `vite.config.ts`:

```ts
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import { ideTraceVue } from 'chrome-ide-trace/vite';

export default defineConfig({
  plugins: [
    ideTraceVue(),
    vue()
  ]
});
```

The plugin only runs in Vite dev server mode.

## Load the Chrome extension locally

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Click Load unpacked.
4. Select `/Users/adityapatel/Documents/GitHub/chrome-ide-trace/extension`.

## Install the native host

For a published Chrome Web Store extension, pass the Chrome extension ID explicitly:

```bash
npx chrome-ide-trace install-native-host <chrome-extension-id>
```

For local extension development from this repository, the installer can detect the unpacked extension after it is loaded:

```bash
node scripts/install-native-host.mjs
```

The installer writes the Chrome native messaging manifest and copies the host into:

```text
~/Library/Application Support/IDE Trace/native-host
```

## Use it

1. Start the Ionic Vue app with Vite dev server.
2. Open the app in Chrome.
3. Open DevTools, go to Elements, and select a DOM node.
4. Open the `IDE Trace` sidebar in Elements.
5. Click `Open in IDE`.

You can also right-click inside the page and use `Open source in IDE` when the clicked element has a trace.

The default editor URL is:

```text
antigravity-ide://file/{encodedFile}:{line}:{column}
```

The sidebar settings let you switch to:

```text
vscode://file/{encodedFile}:{line}:{column}
```

## Notes

- The extension looks for the nearest ancestor with `data-ide-trace-file`, so selecting text nodes or Ionic shadow DOM internals can still resolve to the owning Vue template element.
- If a selected node has no trace, confirm the app is running through Vite dev server with `ideTraceVue()` before `vue()` in the plugin list.
- This is intended for local development only. Do not enable the Vite plugin in production builds.

## Chrome Web Store package

Create a Web Store zip with:

```bash
npm run package:extension
```

The zip is written under `release/`. See `docs/chrome-web-store.md` for listing copy, privacy notes, and the first-submission checklist.

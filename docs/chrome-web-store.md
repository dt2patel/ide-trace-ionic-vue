# Chrome Web Store Release Notes

This document is the working checklist for publishing IDE Trace to the Chrome Web Store.

## Positioning

Existing tools overlap with parts of this workflow:

- Vue DevTools can open Vue components in an editor from the Vue component tree.
- Some extensions open GitHub or GitLab file links in VS Code.

IDE Trace is different because it maps a selected or right-clicked live DOM node back to the annotated Vue SFC template source line. The first supported workflow is local Ionic Vue/Vite development with Antigravity or VS Code.

## Package

Create the Chrome Web Store zip:

```bash
cd /Users/adityapatel/Documents/GitHub/chrome-ide-trace
npm run package:extension
```

The package is written to:

```text
release/chrome-ide-trace-0.1.0-chrome-web-store.zip
```

Only files under `extension/` are included in the Chrome Web Store package. The native host and Vite plugin are installed from npm.

## First Submission

1. Register or open the Chrome Web Store developer account.
2. Upload `release/chrome-ide-trace-0.1.0-chrome-web-store.zip`.
3. Use unlisted or trusted testers for the first submission.
4. Copy the final Chrome extension ID from the Developer Dashboard.
5. Install the native host for that ID:

```bash
npx chrome-ide-trace install-native-host <chrome-extension-id>
```

The Web Store cannot install the local native messaging host by itself, so users install it with the npm binary.

## Listing Draft

Name:

```text
IDE Trace for Ionic Vue
```

Short description:

```text
Open a selected local Ionic Vue DOM node in your editor at the matching source line.
```

Category:

```text
Developer Tools
```

Detailed description:

```text
IDE Trace connects Chrome DevTools Elements inspection to local Ionic Vue source files.

When your Vite dev server uses the IDE Trace Vue plugin, Vue SFC template nodes are annotated with source file, line, and column metadata. The Chrome DevTools sidebar reads that metadata from the selected DOM node or nearest traced ancestor and opens the matching source location in Antigravity or VS Code through a local native messaging host.

Use it for local development when inspecting rendered Ionic Vue markup and jumping directly to the template that generated it.

Requires:
- A local Ionic Vue or Vue app running through Vite
- The IDE Trace Vite plugin installed in the app
- The IDE Trace native host installed locally

No browsing data is collected or transmitted.
```

## Privacy Tab Draft

Single purpose:

```text
Open annotated local Vue development DOM nodes in a local code editor.
```

Data handling:

```text
The extension reads source-location attributes from localhost development pages and sends them only to a local native messaging host to open the user's editor. It does not collect, transmit, sell, or share user data.
```

Permission justifications:

```text
contextMenus: Adds an "Open source in IDE" command for right-clicked traced DOM nodes.

nativeMessaging: Sends local source-location editor URLs to the installed native host so Chrome can open Antigravity or VS Code without repeated browser confirmation dialogs.

storage: Saves the user's editor URL template.

localhost site access: Reads dev-only data-ide-trace attributes from local Vite development pages.
```

Remote code statement:

```text
The extension does not execute remotely hosted code. All extension JavaScript and CSS is packaged with the extension.
```

## Reviewer Test Instructions

```text
1. Install the submitted extension package.
2. Install the native host:
   npx chrome-ide-trace install-native-host <extension-id>
3. In a local Vite Vue app, install chrome-ide-trace as a dev dependency.
4. Add ideTraceVue() before vue() in vite.config.ts.
5. Start the Vite dev server and open the app at http://localhost:<port>.
6. Open Chrome DevTools > Elements.
7. Select an annotated DOM node.
8. Open the IDE Trace sidebar.
9. Click Open in IDE and confirm the source file opens locally.
```

## Release Checklist

- Run `npm test`.
- Run `npm run build`.
- Run `npm run package:extension`.
- Confirm `extension/manifest.json` has no `<all_urls>` host permission.
- Confirm the package zip contains no source repo files outside `extension/`.
- Confirm native host logs are off by default.
- Publish as unlisted or trusted-testers first.
- After the Web Store ID is final, document the exact native-host installer command for that ID.

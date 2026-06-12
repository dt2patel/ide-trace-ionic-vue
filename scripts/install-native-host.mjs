#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HOST_NAME = 'com.adityapatel.ide_trace';

const scriptPath = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(scriptPath), '..');
const extensionPath = path.resolve(repoRoot, 'extension');
const hostPath = path.resolve(repoRoot, 'native/ide-trace-host.js');
const launcherSourcePath = path.resolve(repoRoot, 'native/ide-trace-host-launcher.c');
const defaultInstallDirectory = path.join(
  os.homedir(),
  'Library/Application Support/IDE Trace/native-host'
);
const defaultManifestPath = path.join(
  os.homedir(),
  'Library/Application Support/Google/Chrome/NativeMessagingHosts',
  `${HOST_NAME}.json`
);

export function findExtensionIdsInPreferences(preferences, targetExtensionPath) {
  const settings = preferences?.extensions?.settings || {};
  const normalizedTarget = path.resolve(targetExtensionPath);

  return Object.entries(settings)
    .filter(([, value]) => {
      if (!value || typeof value !== 'object') return false;
      if (typeof value.path !== 'string') return false;
      return path.resolve(value.path) === normalizedTarget;
    })
    .map(([extensionId]) => extensionId);
}

export function buildNativeHostManifest({ extensionIds, hostPath: nativeHostPath }) {
  return {
    name: HOST_NAME,
    description: 'Open IDE Trace source locations in a local editor',
    path: nativeHostPath,
    type: 'stdio',
    allowed_origins: extensionIds.map((extensionId) => `chrome-extension://${extensionId}/`)
  };
}

export function buildNativeHostWrapper({ nodePath, scriptPath }) {
  return `#!/bin/sh
exec "${escapeShellDoubleQuoted(nodePath)}" "${escapeShellDoubleQuoted(scriptPath)}" "$@"
`;
}

export function buildNativeHostLauncherCompileArgs({ nodePath, scriptPath, sourcePath, outputPath }) {
  return [
    sourcePath,
    '-o',
    outputPath,
    `-DNODE_PATH=${JSON.stringify(nodePath)}`,
    `-DHOST_SCRIPT_PATH=${JSON.stringify(scriptPath)}`
  ];
}

export function escapeShellDoubleQuoted(value) {
  return String(value).replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('$', '\\$').replaceAll('`', '\\`');
}

export function getChromePreferencePaths(chromeRoot = path.join(os.homedir(), 'Library/Application Support/Google/Chrome')) {
  const paths = [];
  const visit = (directory, depth) => {
    if (depth > 3 || !fs.existsSync(directory)) return;

    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const entryPath = path.join(directory, entry.name);
      if (entry.isFile() && (entry.name === 'Preferences' || entry.name === 'Secure Preferences')) {
        paths.push(entryPath);
      } else if (entry.isDirectory()) {
        visit(entryPath, depth + 1);
      }
    }
  };

  visit(chromeRoot, 0);
  return paths;
}

export function findInstalledExtensionIds(targetExtensionPath = extensionPath) {
  const ids = new Set();

  for (const preferencePath of getChromePreferencePaths()) {
    try {
      const preferences = JSON.parse(fs.readFileSync(preferencePath, 'utf8'));
      for (const id of findExtensionIdsInPreferences(preferences, targetExtensionPath)) {
        ids.add(id);
      }
    } catch {
      // Chrome can rewrite preferences while this script runs. Ignore unreadable snapshots.
    }
  }

  return [...ids].sort();
}

export function getNativeHostInstallPaths(installDirectory = defaultInstallDirectory) {
  return {
    installDirectory,
    hostPath: path.join(installDirectory, 'ide-trace-host.js'),
    wrapperPath: path.join(installDirectory, 'ide-trace-host'),
    launcherSourcePath
  };
}

export function installNativeHost({
  extensionIds,
  manifestPath = defaultManifestPath,
  installDirectory = defaultInstallDirectory
} = {}) {
  const ids = extensionIds?.length ? extensionIds : findInstalledExtensionIds(extensionPath);
  if (ids.length === 0) {
    throw new Error(`No loaded Chrome extension was found for ${extensionPath}`);
  }

  const installPaths = getNativeHostInstallPaths(installDirectory);
  fs.mkdirSync(installPaths.installDirectory, { recursive: true });
  fs.copyFileSync(hostPath, installPaths.hostPath);
  fs.chmodSync(installPaths.hostPath, 0o755);

  const nodePath = process.execPath;
  execFileSync('cc', buildNativeHostLauncherCompileArgs({
    nodePath,
    scriptPath: installPaths.hostPath,
    sourcePath: installPaths.launcherSourcePath,
    outputPath: installPaths.wrapperPath
  }));
  fs.chmodSync(installPaths.wrapperPath, 0o755);

  const manifest = buildNativeHostManifest({
    hostPath: installPaths.wrapperPath,
    extensionIds: ids
  });

  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  return {
    extensionIds: ids,
    manifestPath,
    installDirectory: installPaths.installDirectory,
    manifest
  };
}

if (process.argv[1] === scriptPath) {
  try {
    const args = process.argv.slice(2).filter(Boolean);
    const explicitIds = args[0] === 'install-native-host' ? args.slice(1) : args;
    const result = installNativeHost({
      extensionIds: explicitIds.length ? explicitIds : undefined
    });
    console.log(`Installed ${HOST_NAME}`);
    console.log(`Manifest: ${result.manifestPath}`);
    console.log(`Native host: ${result.installDirectory}`);
    console.log(`Extension IDs: ${result.extensionIds.join(', ')}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

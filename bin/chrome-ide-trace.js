#!/usr/bin/env node
import { HOST_NAME, installNativeHost } from '../scripts/install-native-host.mjs';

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

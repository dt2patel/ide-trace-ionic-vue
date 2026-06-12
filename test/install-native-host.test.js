import { describe, expect, it } from 'vitest';
import path from 'node:path';
import {
  buildNativeHostLauncherCompileArgs,
  buildNativeHostManifest,
  buildNativeHostWrapper,
  findExtensionIdsInPreferences,
  getNativeHostInstallPaths
} from '../scripts/install-native-host.mjs';

describe('install-native-host helpers', () => {
  it('finds unpacked extension IDs by absolute extension path', () => {
    const extensionPath = '/Users/adityapatel/Documents/GitHub/chrome-ide-trace/extension';
    const preferences = {
      extensions: {
        settings: {
          abcdefghijklmnopabcdefghijklmnop: {
            path: extensionPath,
            manifest: { name: 'IDE Trace for Ionic Vue' }
          },
          other: {
            path: '/tmp/other'
          }
        }
      }
    };

    expect(findExtensionIdsInPreferences(preferences, extensionPath)).toEqual([
      'abcdefghijklmnopabcdefghijklmnop'
    ]);
  });

  it('builds a Chrome native host manifest for the discovered extension', () => {
    const hostPath = path.resolve('/Users/adityapatel/Documents/GitHub/chrome-ide-trace/native/ide-trace-host.js');

    expect(buildNativeHostManifest({
      hostPath,
      extensionIds: ['abcdefghijklmnopabcdefghijklmnop']
    })).toEqual({
      name: 'com.adityapatel.ide_trace',
      description: 'Open IDE Trace source locations in a local editor',
      path: hostPath,
      type: 'stdio',
      allowed_origins: ['chrome-extension://abcdefghijklmnopabcdefghijklmnop/']
    });
  });

  it('builds a wrapper that launches Node with absolute paths', () => {
    expect(buildNativeHostWrapper({
      nodePath: '/opt/homebrew/bin/node',
      scriptPath: '/Users/adityapatel/Documents/GitHub/chrome-ide-trace/native/ide-trace-host.js'
    })).toBe(`#!/bin/sh
exec "/opt/homebrew/bin/node" "/Users/adityapatel/Documents/GitHub/chrome-ide-trace/native/ide-trace-host.js" "$@"
`);
  });

  it('builds launcher compile args with literal Node and script paths', () => {
    expect(buildNativeHostLauncherCompileArgs({
      nodePath: '/opt/homebrew/bin/node',
      scriptPath: '/Users/adityapatel/Documents/GitHub/chrome-ide-trace/native/ide-trace-host.js',
      sourcePath: '/Users/adityapatel/Documents/GitHub/chrome-ide-trace/native/ide-trace-host-launcher.c',
      outputPath: '/Users/adityapatel/Documents/GitHub/chrome-ide-trace/native/ide-trace-host'
    })).toEqual([
      '/Users/adityapatel/Documents/GitHub/chrome-ide-trace/native/ide-trace-host-launcher.c',
      '-o',
      '/Users/adityapatel/Documents/GitHub/chrome-ide-trace/native/ide-trace-host',
      '-DNODE_PATH="/opt/homebrew/bin/node"',
      '-DHOST_SCRIPT_PATH="/Users/adityapatel/Documents/GitHub/chrome-ide-trace/native/ide-trace-host.js"'
    ]);
  });

  it('uses a stable install directory for npm-installed native hosts', () => {
    expect(getNativeHostInstallPaths('/Users/adityapatel/Library/Application Support/IDE Trace/native-host')).toMatchObject({
      installDirectory: '/Users/adityapatel/Library/Application Support/IDE Trace/native-host',
      hostPath: '/Users/adityapatel/Library/Application Support/IDE Trace/native-host/ide-trace-host.js',
      wrapperPath: '/Users/adityapatel/Library/Application Support/IDE Trace/native-host/ide-trace-host'
    });
  });
});

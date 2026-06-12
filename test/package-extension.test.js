import { describe, expect, it } from 'vitest';
import { buildPackageFileName, buildZipArgs } from '../scripts/package-extension.mjs';

describe('extension packaging helpers', () => {
  it('builds a versioned Web Store package name', () => {
    expect(buildPackageFileName({ name: 'chrome-ide-trace', version: '0.1.0' })).toBe(
      'chrome-ide-trace-0.1.0-chrome-web-store.zip'
    );
  });

  it('zips extension contents without macOS metadata', () => {
    expect(buildZipArgs('/tmp/release/pkg.zip')).toEqual([
      '-qr',
      '/tmp/release/pkg.zip',
      '.',
      '-x',
      '*.DS_Store',
      '-x',
      '__MACOSX/*'
    ]);
  });
});

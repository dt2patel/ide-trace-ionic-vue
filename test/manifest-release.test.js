import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const repoRoot = path.resolve(import.meta.dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, 'extension/manifest.json'), 'utf8'));

describe('Chrome Web Store manifest readiness', () => {
  it('declares required extension icon sizes', () => {
    expect(manifest.icons).toEqual({
      16: 'icons/icon-16.png',
      32: 'icons/icon-32.png',
      48: 'icons/icon-48.png',
      128: 'icons/icon-128.png'
    });
  });

  it('keeps permissions scoped to the extension purpose', () => {
    expect(manifest.permissions).toEqual(['contextMenus', 'nativeMessaging', 'storage']);
    expect(manifest.host_permissions || []).not.toContain('<all_urls>');
  });

  it('injects the context-menu helper only into local dev server pages', () => {
    expect(manifest.content_scripts).toHaveLength(1);
    expect(manifest.content_scripts[0].matches).toEqual([
      'http://localhost/*',
      'https://localhost/*',
      'http://127.0.0.1/*',
      'https://127.0.0.1/*'
    ]);
  });

  it('uses a Chrome Web Store compatible short description', () => {
    expect(manifest.description.length).toBeLessThanOrEqual(132);
  });
});

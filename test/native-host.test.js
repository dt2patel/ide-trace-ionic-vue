import { PassThrough } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createOpenArgs, isAllowedEditorUrl, readNativeMessage } from '../native/ide-trace-host.js';

function encodeNativeMessage(message) {
  const body = Buffer.from(JSON.stringify(message), 'utf8');
  const header = Buffer.alloc(4);
  header.writeUInt32LE(body.length, 0);
  return Buffer.concat([header, body]);
}

function timeoutAfter(ms) {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error('Timed out waiting for native message.')), ms);
  });
}

describe('native host open helpers', () => {
  it('allows Antigravity and VS Code editor URLs', () => {
    expect(isAllowedEditorUrl('antigravity-ide://file/Users/aditya/App.vue:12:1')).toBe(true);
    expect(isAllowedEditorUrl('vscode://file/Users/aditya/App.vue:12:1')).toBe(true);
  });

  it('rejects non-editor URLs', () => {
    expect(isAllowedEditorUrl('https://example.com')).toBe(false);
    expect(isAllowedEditorUrl('file:///Users/aditya/App.vue')).toBe(false);
    expect(isAllowedEditorUrl('')).toBe(false);
  });

  it('opens URLs through macOS open without shell interpolation', () => {
    expect(createOpenArgs('antigravity-ide://file/Users/aditya/App.vue:12:1')).toEqual([
      '/usr/bin/open',
      ['antigravity-ide://file/Users/aditya/App.vue:12:1']
    ]);
  });

  it('reads one complete native message without waiting for stdin to close', async () => {
    const input = new PassThrough();
    const result = readNativeMessage(input);

    input.write(encodeNativeMessage({ type: 'PING' }));

    await expect(Promise.race([result, timeoutAfter(50)])).resolves.toEqual({ type: 'PING' });

    input.destroy();
  });
});

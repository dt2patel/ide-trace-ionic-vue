import { describe, expect, it } from 'vitest';
import { getOpenStatus, openTraceInEditor } from '../extension/shared/open-trace.js';

const trace = {
  file: '/Users/aditya/App.vue',
  line: 12,
  column: 1
};

describe('openTraceInEditor', () => {
  it('opens through the app-started open server', async () => {
    const openedUrls = [];

    const result = await openTraceInEditor(trace, {
      openWithServer: async (url) => {
        openedUrls.push(url);
      }
    });

    expect(result).toMatchObject({ ok: true, method: 'server' });
    expect(openedUrls).toEqual(['antigravity-ide://file/Users/aditya/App.vue:12:1']);
  });

  it('reports a clear error when the open server is unavailable', async () => {
    const result = await openTraceInEditor(trace, {
      openWithServer: async () => {
        throw new Error('server offline');
      }
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain('server offline');
  });
});

describe('getOpenStatus', () => {
  it('reports the server as available when the ping succeeds', async () => {
    const result = await getOpenStatus({
      pingOpenServer: async () => true
    });

    expect(result).toEqual({ server: true });
  });

  it('does not treat an unrelated localhost response as the IDE Trace server', async () => {
    const originalFetch = globalThis.fetch;

    globalThis.fetch = async () => new Response(JSON.stringify({
      ok: true,
      service: 'other-local-tool'
    }), {
      status: 200,
      headers: {
        'content-type': 'application/json'
      }
    });

    try {
      const result = await getOpenStatus();

      expect(result.server).toBe(false);
      expect(result.error).toBeTruthy();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

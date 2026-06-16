import { describe, expect, it } from 'vitest';
import { getOpenStatus, openTraceInEditor } from '../extension/shared/open-trace.js';

const trace = {
  file: '/Users/aditya/App.vue',
  line: 12,
  column: 1
};

describe('openTraceInEditor', () => {
  it('uses the app-started open server before the native host', async () => {
    const openedUrls = [];
    let nativeCalls = 0;

    const result = await openTraceInEditor(trace, {
      openWithServer: async (url) => {
        openedUrls.push(url);
      },
      sendNativeMessage: async () => {
        nativeCalls += 1;
      }
    });

    expect(result).toMatchObject({ ok: true, method: 'server' });
    expect(openedUrls).toEqual(['antigravity-ide://file/Users/aditya/App.vue:12:1']);
    expect(nativeCalls).toBe(0);
  });

  it('falls back to the native host when the app-started server is unavailable', async () => {
    const nativeMessages = [];

    const result = await openTraceInEditor(trace, {
      openWithServer: async () => {
        throw new Error('server offline');
      },
      sendNativeMessage: async (message) => {
        nativeMessages.push(message);
      }
    });

    expect(result).toMatchObject({ ok: true, method: 'native' });
    expect(nativeMessages).toEqual([{
      type: 'OPEN_URL',
      url: 'antigravity-ide://file/Users/aditya/App.vue:12:1'
    }]);
  });

  it('reports a clear error when neither opener is available', async () => {
    const result = await openTraceInEditor(trace, {
      openWithServer: async () => {
        throw new Error('server offline');
      },
      sendNativeMessage: async () => {
        throw new Error('native host missing');
      }
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain('server offline');
    expect(result.error).toContain('native host missing');
  });
});

describe('getOpenStatus', () => {
  it('checks the app-started server before the native host', async () => {
    let nativeCalls = 0;

    const result = await getOpenStatus({
      pingOpenServer: async () => true,
      sendNativeMessage: async () => {
        nativeCalls += 1;
      }
    });

    expect(result).toEqual({ server: true, native: false });
    expect(nativeCalls).toBe(0);
  });

  it('does not treat an unrelated localhost response as the IDE Trace server', async () => {
    const originalFetch = globalThis.fetch;
    let nativeCalls = 0;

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
      const result = await getOpenStatus({
        sendNativeMessage: async () => {
          nativeCalls += 1;
        }
      });

      expect(result).toEqual({ server: false, native: true });
      expect(nativeCalls).toBe(1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

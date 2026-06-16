import { describe, expect, it } from 'vitest';
import {
  OPEN_SERVER_OPEN_PATH,
  OPEN_SERVER_STATUS_PATH,
  startIdeTraceOpenServer
} from '../src/open-server';

describe('IDE Trace open server', () => {
  it('reports status on localhost', async () => {
    const started = await startIdeTraceOpenServer({
      port: 0,
      openEditorUrl: async () => {}
    });

    try {
      const response = await fetch(`${started.url}${OPEN_SERVER_STATUS_PATH}`);
      await expect(response.json()).resolves.toMatchObject({
        ok: true,
        service: 'chrome-ide-trace-open-server'
      });
    } finally {
      await started.close();
    }
  });

  it('opens approved editor URLs without shell interpolation', async () => {
    const openedUrls: string[] = [];
    const started = await startIdeTraceOpenServer({
      port: 0,
      openEditorUrl: async (url) => {
        openedUrls.push(url);
      }
    });

    try {
      const response = await fetch(`${started.url}${OPEN_SERVER_OPEN_PATH}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          url: 'antigravity-ide://file/Users/aditya/App.vue:12:1'
        })
      });

      await expect(response.json()).resolves.toMatchObject({ ok: true });
      expect(openedUrls).toEqual(['antigravity-ide://file/Users/aditya/App.vue:12:1']);
    } finally {
      await started.close();
    }
  });

  it('rejects non-editor URLs', async () => {
    const openedUrls: string[] = [];
    const started = await startIdeTraceOpenServer({
      port: 0,
      openEditorUrl: async (url) => {
        openedUrls.push(url);
      }
    });

    try {
      const response = await fetch(`${started.url}${OPEN_SERVER_OPEN_PATH}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          url: 'https://example.com'
        })
      });

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({
        ok: false,
        error: 'Unsupported editor URL.'
      });
      expect(openedUrls).toEqual([]);
    } finally {
      await started.close();
    }
  });
});

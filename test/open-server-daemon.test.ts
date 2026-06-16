import { describe, expect, it } from 'vitest';
import { createServer } from 'node:http';
import { ensureIdeTraceOpenServer, resolveOpenServerBinPath } from '../src/open-server-daemon';

describe('ensureIdeTraceOpenServer', () => {
  it('reuses an already running shared opener server', async () => {
    const spawns: string[][] = [];

    const result = await ensureIdeTraceOpenServer(
      { port: 51204 },
      {
        ping: async () => true,
        spawn: (_command, args) => {
          spawns.push(args);
          return { unref() {} };
        },
        resolveBinPath: () => '/repo/bin/ide-trace-open-server.js'
      }
    );

    expect(result.started).toBe(false);
    expect(result.url).toBe('http://127.0.0.1:51204');
    expect(spawns).toEqual([]);
  });

  it('starts one detached opener server when none is running', async () => {
    const spawns: string[][] = [];
    let pingAttempts = 0;

    const result = await ensureIdeTraceOpenServer(
      { port: 51204, startupTimeoutMs: 1000 },
      {
        ping: async () => {
          pingAttempts += 1;
          return pingAttempts > 1;
        },
        sleep: async () => {},
        spawn: (_command, args) => {
          spawns.push(args);
          return { unref() {} };
        },
        resolveBinPath: () => '/repo/bin/ide-trace-open-server.js'
      }
    );

    expect(result.started).toBe(true);
    expect(spawns).toEqual([[
      '/repo/bin/ide-trace-open-server.js',
      '--host',
      '127.0.0.1',
      '--port',
      '51204'
    ]]);
  });

  it('does not reuse an unrelated localhost service on the opener port', async () => {
    const server = createServer((_req, res) => {
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ ok: true, service: 'other-local-tool' }));
    });

    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => resolve());
    });

    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const spawns: string[][] = [];

    try {
      await expect(ensureIdeTraceOpenServer(
        { port, startupTimeoutMs: 10 },
        {
          sleep: async () => {},
          spawn: (_command, args) => {
            spawns.push(args);
            return { unref() {} };
          },
          resolveBinPath: () => '/repo/bin/ide-trace-open-server.js'
        }
      )).rejects.toThrow(`Timed out starting IDE Trace open server at http://127.0.0.1:${port}.`);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        });
      });
    }

    expect(spawns).toHaveLength(1);
  });
});

describe('resolveOpenServerBinPath', () => {
  it('resolves the daemon script from source and dist module URLs', () => {
    expect(resolveOpenServerBinPath('file:///repo/src/open-server-daemon.ts')).toBe('/repo/bin/ide-trace-open-server.js');
    expect(resolveOpenServerBinPath('file:///repo/dist/src/open-server-daemon.js')).toBe('/repo/bin/ide-trace-open-server.js');
  });
});

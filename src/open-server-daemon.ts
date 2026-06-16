import { spawn as spawnProcess, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { request } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_OPEN_SERVER_HOST,
  DEFAULT_OPEN_SERVER_PORT,
  OPEN_SERVER_SERVICE,
  OPEN_SERVER_STATUS_PATH
} from './open-server.js';

export interface IdeTraceOpenServerOptions {
  enabled?: boolean;
  host?: string;
  port?: number;
  startupTimeoutMs?: number;
}

export interface EnsureIdeTraceOpenServerResult {
  started: boolean;
  url: string;
  statusUrl: string;
}

interface EnsureIdeTraceOpenServerDependencies {
  ping?: (url: string, timeoutMs: number) => Promise<boolean>;
  sleep?: (ms: number) => Promise<void>;
  spawn?: (command: string, args: string[]) => Pick<ChildProcess, 'unref'>;
  resolveBinPath?: () => string;
}

const DEFAULT_STARTUP_TIMEOUT_MS = 3000;
const STARTUP_POLL_INTERVAL_MS = 50;
const STATUS_PING_TIMEOUT_MS = 250;

export async function ensureIdeTraceOpenServer(
  options: IdeTraceOpenServerOptions = {},
  dependencies: EnsureIdeTraceOpenServerDependencies = {}
): Promise<EnsureIdeTraceOpenServerResult> {
  const host = options.host ?? DEFAULT_OPEN_SERVER_HOST;
  const port = options.port ?? DEFAULT_OPEN_SERVER_PORT;
  const startupTimeoutMs = options.startupTimeoutMs ?? DEFAULT_STARTUP_TIMEOUT_MS;
  const url = `http://${host}:${port}`;
  const statusUrl = `${url}${OPEN_SERVER_STATUS_PATH}`;
  const ping = dependencies.ping ?? pingOpenServer;
  const sleep = dependencies.sleep ?? sleepFor;

  if (await ping(statusUrl, STATUS_PING_TIMEOUT_MS)) {
    return { started: false, url, statusUrl };
  }

  const binPath = (dependencies.resolveBinPath ?? resolveOpenServerBinPath)();
  if (!existsSync(binPath) && !dependencies.resolveBinPath) {
    throw new Error(`IDE Trace open server script was not found at ${binPath}.`);
  }

  const spawn = dependencies.spawn ?? spawnDetached;
  const child = spawn(process.execPath, [binPath, '--host', host, '--port', String(port)]);
  child.unref?.();

  const deadline = Date.now() + startupTimeoutMs;
  while (Date.now() < deadline) {
    if (await ping(statusUrl, STATUS_PING_TIMEOUT_MS)) {
      return { started: true, url, statusUrl };
    }

    await sleep(STARTUP_POLL_INTERVAL_MS);
  }

  throw new Error(`Timed out starting IDE Trace open server at ${url}.`);
}

export function resolveOpenServerBinPath(moduleUrl?: string): string {
  const modulePath = moduleUrl ? fileURLToPath(moduleUrl) : resolveCurrentModulePath();
  const moduleDirectory = path.dirname(modulePath);
  const packageRoot = path.basename(moduleDirectory) === 'src' && path.basename(path.dirname(moduleDirectory)) === 'dist'
    ? path.dirname(path.dirname(moduleDirectory))
    : path.dirname(moduleDirectory);

  return path.join(packageRoot, 'bin', 'ide-trace-open-server.js');
}

function resolveCurrentModulePath(): string {
  if (typeof __filename === 'string') return __filename;
  return fileURLToPath(import.meta.url);
}

function spawnDetached(command: string, args: string[]): Pick<ChildProcess, 'unref'> {
  return spawnProcess(command, args, {
    detached: true,
    stdio: 'ignore'
  });
}

function pingOpenServer(url: string, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const req = request(url, {
      method: 'GET',
      timeout: timeoutMs
    }, (res) => {
      let body = '';

      res.setEncoding('utf8');
      res.on('data', (chunk: string) => {
        body += chunk;
      });
      res.on('end', () => {
        if (res.statusCode !== 200) {
          resolve(false);
          return;
        }

        try {
          const status = JSON.parse(body);
          resolve(status?.ok === true && status?.service === OPEN_SERVER_SERVICE);
        } catch {
          resolve(false);
        }
      });
    });

    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
    req.end();
  });
}

function sleepFor(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

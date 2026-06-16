import { execFile } from 'node:child_process';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { createOpenArgs, isAllowedEditorUrl } from './editor-url.js';

export const DEFAULT_OPEN_SERVER_HOST = '127.0.0.1';
export const DEFAULT_OPEN_SERVER_PORT = 51204;
export const OPEN_SERVER_SERVICE = 'chrome-ide-trace-open-server';
export const OPEN_SERVER_STATUS_PATH = '/__ide_trace/status';
export const OPEN_SERVER_OPEN_PATH = '/__ide_trace/open';

export interface IdeTraceOpenServerOptions {
  host?: string;
  port?: number;
  openEditorUrl?: (url: string) => Promise<void>;
}

export interface StartedIdeTraceOpenServer {
  server: Server;
  url: string;
  close: () => Promise<void>;
}

const MAX_BODY_BYTES = 16 * 1024;

export function createIdeTraceOpenServer(options: IdeTraceOpenServerOptions = {}): Server {
  const openEditorUrl = options.openEditorUrl ?? openEditorUrlWithMacOpen;

  return createServer(async (req, res) => {
    setCorsHeaders(res);

    if (req.method === 'OPTIONS') {
      sendJson(res, 204, null);
      return;
    }

    if (req.method === 'GET' && req.url === OPEN_SERVER_STATUS_PATH) {
      sendJson(res, 200, {
        ok: true,
        service: OPEN_SERVER_SERVICE
      });
      return;
    }

    if (req.method !== 'POST' || req.url !== OPEN_SERVER_OPEN_PATH) {
      sendJson(res, 404, {
        ok: false,
        error: 'Not found.'
      });
      return;
    }

    try {
      const body = await readJsonBody(req);
      if (!body || typeof body.url !== 'string') {
        throw new Error('Missing editor URL.');
      }
      if (!isAllowedEditorUrl(body.url)) {
        throw new Error('Unsupported editor URL.');
      }

      await openEditorUrl(body.url);
      sendJson(res, 200, { ok: true });
    } catch (error) {
      sendJson(res, 400, {
        ok: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  });
}

export function startIdeTraceOpenServer(options: IdeTraceOpenServerOptions = {}): Promise<StartedIdeTraceOpenServer> {
  const host = options.host ?? DEFAULT_OPEN_SERVER_HOST;
  const port = options.port ?? DEFAULT_OPEN_SERVER_PORT;
  const server = createIdeTraceOpenServer(options);

  return new Promise((resolve, reject) => {
    const onError = (error: Error) => {
      server.off('listening', onListening);
      reject(error);
    };
    const onListening = () => {
      server.off('error', onError);
      const address = server.address();
      const resolvedPort = typeof address === 'object' && address ? address.port : port;
      const url = `http://${host}:${resolvedPort}`;

      resolve({
        server,
        url,
        close: () => new Promise((closeResolve, closeReject) => {
          server.close((error) => {
            if (error) {
              closeReject(error);
              return;
            }

            closeResolve();
          });
        })
      });
    };

    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, host);
  });
}

export function openEditorUrlWithMacOpen(url: string): Promise<void> {
  const [command, args] = createOpenArgs(url);

  return new Promise((resolve, reject) => {
    execFile(command, args, (error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

async function readJsonBody(req: IncomingMessage): Promise<{ url?: unknown }> {
  const body = await readRequestBody(req);

  try {
    return JSON.parse(body);
  } catch {
    throw new Error('Invalid JSON request.');
  }
}

function readRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';

    req.setEncoding('utf8');
    req.on('data', (chunk: string) => {
      body += chunk;

      if (body.length > MAX_BODY_BYTES) {
        req.destroy();
        reject(new Error('Request body is too large.'));
      }
    });
    req.on('error', reject);
    req.on('end', () => resolve(body));
  });
}

function setCorsHeaders(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('content-type', 'application/json');
  res.end(body === null ? '' : JSON.stringify(body));
}

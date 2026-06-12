#!/usr/bin/env node
import { execFile } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ALLOWED_PROTOCOLS = new Set(['antigravity-ide:', 'vscode:']);
const LOG_DIR = join(homedir(), 'Library', 'Logs', 'IDE Trace');
const LOG_FILE = join(LOG_DIR, 'native-host.log');
const LOG_FLAG_FILE = join(homedir(), 'Library', 'Application Support', 'IDE Trace', 'enable-native-host-logging');

function logNativeHost(event, details = {}) {
  try {
    if (process.env.IDE_TRACE_NATIVE_LOG !== '1' && !existsSync(LOG_FLAG_FILE)) {
      return;
    }

    mkdirSync(LOG_DIR, { recursive: true });
    appendFileSync(LOG_FILE, `${JSON.stringify({
      at: new Date().toISOString(),
      pid: process.pid,
      event,
      ...details
    })}\n`);
  } catch {
    // Native messaging reserves stdout for protocol frames; logging must never interfere.
  }
}

export function isAllowedEditorUrl(url) {
  try {
    const parsed = new URL(url);
    return ALLOWED_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

export function createOpenArgs(url) {
  if (!isAllowedEditorUrl(url)) {
    throw new Error('Unsupported editor URL.');
  }
  return ['/usr/bin/open', [url]];
}

export function readNativeMessage(input = process.stdin) {
  return new Promise((resolve, reject) => {
    let buffer = Buffer.alloc(0);
    let settled = false;

    const cleanup = () => {
      input.off('data', onData);
      input.off('error', onError);
      input.off('end', onEnd);
    };

    const settle = (callback, value) => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      callback(value);
    };

    const readFrame = () => {
      if (buffer.length < 4) {
        return;
      }

      const length = buffer.readUInt32LE(0);
      if (buffer.length < 4 + length) {
        return;
      }

      const body = buffer.subarray(4, 4 + length);
      try {
        const message = JSON.parse(body.toString('utf8'));
        logNativeHost('message-read', { type: message?.type, length });
        settle(resolve, message);
      } catch (error) {
        logNativeHost('message-parse-failed', {
          error: error instanceof Error ? error.message : String(error)
        });
        settle(reject, error);
      }
    };

    function onData(chunk) {
      buffer = Buffer.concat([buffer, chunk]);
      readFrame();
    }

    function onError(error) {
      settle(reject, error);
    }

    function onEnd() {
      if (buffer.length < 4) {
        logNativeHost('message-missing-header', { bufferedBytes: buffer.length });
        settle(reject, new Error('Missing native message header.'));
        return;
      }

      const length = buffer.readUInt32LE(0);
      if (buffer.length < 4 + length) {
        logNativeHost('message-length-mismatch', { expectedBytes: length, bufferedBytes: buffer.length - 4 });
        settle(reject, new Error('Native message length mismatch.'));
      }
    }

    input.on('data', onData);
    input.on('error', onError);
    input.on('end', onEnd);
  });
}

export function writeNativeMessage(message, output = process.stdout) {
  const body = Buffer.from(JSON.stringify(message), 'utf8');
  const header = Buffer.alloc(4);
  header.writeUInt32LE(body.length, 0);
  output.write(Buffer.concat([header, body]));
}

export function openEditorUrl(url) {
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

async function main() {
  logNativeHost('started', { argv: process.argv });

  try {
    const message = await readNativeMessage();

    if (message?.type === 'PING') {
      logNativeHost('pong');
      writeNativeMessage({ ok: true });
      return;
    }

    if (message?.type !== 'OPEN_URL') {
      throw new Error('Unsupported native message type.');
    }

    logNativeHost('open-url', { url: message.url });
    await openEditorUrl(message.url);
    logNativeHost('open-url-complete');
    writeNativeMessage({ ok: true });
  } catch (error) {
    logNativeHost('failed', {
      error: error instanceof Error ? error.stack || error.message : String(error)
    });
    writeNativeMessage({
      ok: false,
      error: error instanceof Error ? error.message : String(error)
    });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}

import { createOpenUrl, DEFAULT_OPEN_URL_TEMPLATE } from './source-url.js';

export const OPEN_SERVER_BASE_URL = 'http://127.0.0.1:51204';
export const OPEN_SERVER_SERVICE = 'chrome-ide-trace-open-server';
export const OPEN_SERVER_STATUS_URL = `${OPEN_SERVER_BASE_URL}/__ide_trace/status`;
export const OPEN_SERVER_OPEN_URL = `${OPEN_SERVER_BASE_URL}/__ide_trace/open`;

export async function openTraceInEditor(trace, options = {}) {
  const url = createOpenUrl(trace, {
    urlTemplate: options.urlTemplate || DEFAULT_OPEN_URL_TEMPLATE
  });
  const openWithServer = options.openWithServer || sendOpenServerOpenRequest;
  const sendNativeMessage = options.sendNativeMessage;

  try {
    await openWithServer(url);
    return { ok: true, method: 'server', url };
  } catch (serverError) {
    try {
      await sendNativeMessage({ type: 'OPEN_URL', url });
      return { ok: true, method: 'native', url };
    } catch (nativeError) {
      return {
        ok: false,
        method: 'server',
        url,
        error: `IDE Trace opener unavailable. Server: ${formatError(serverError)}. Native host: ${formatError(nativeError)}.`
      };
    }
  }
}

export async function getOpenStatus(options = {}) {
  const pingOpenServer = options.pingOpenServer || sendOpenServerStatusRequest;
  const sendNativeMessage = options.sendNativeMessage;

  try {
    await pingOpenServer();
    return { server: true, native: false };
  } catch (serverError) {
    try {
      await sendNativeMessage({ type: 'PING' });
      return { server: false, native: true };
    } catch (nativeError) {
      return {
        server: false,
        native: false,
        error: `Server: ${formatError(serverError)}. Native host: ${formatError(nativeError)}.`
      };
    }
  }
}

async function sendOpenServerOpenRequest(url) {
  const response = await fetch(OPEN_SERVER_OPEN_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json'
    },
    body: JSON.stringify({ url })
  });

  await assertOkResponse(response);
}

async function sendOpenServerStatusRequest() {
  const response = await fetch(OPEN_SERVER_STATUS_URL);
  const body = await assertOkResponse(response);

  if (body?.service !== OPEN_SERVER_SERVICE) {
    throw new Error('Unexpected IDE Trace open server response.');
  }
}

async function assertOkResponse(response) {
  const body = await response.json().catch(() => null);

  if (!response.ok || body?.ok === false) {
    throw new Error(body?.error || `HTTP ${response.status}`);
  }

  return body;
}

function formatError(error) {
  return error instanceof Error ? error.message : String(error);
}

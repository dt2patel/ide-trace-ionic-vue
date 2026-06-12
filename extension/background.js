import { createOpenUrl, DEFAULT_OPEN_URL_TEMPLATE } from './shared/source-url.js';

const MENU_ID = 'open-ionic-vue-source';
const NATIVE_HOST = 'com.adityapatel.ide_trace';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: 'Open source in IDE',
    contexts: ['all']
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID || !tab?.id) return;

  try {
    const response = await chrome.tabs.sendMessage(
      tab.id,
      { type: 'GET_LAST_CONTEXT_TRACE' },
      info.frameId === undefined ? undefined : { frameId: info.frameId }
    );

    if (!response?.trace) return;

    const result = await openTraceInEditor(response.trace);
    if (!result.ok) {
      console.warn('IDE Trace native opener failed.', result.error);
    }
  } catch (error) {
    console.warn('IDE Trace could not open source.', error);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'OPEN_TRACE') {
    openTraceInEditor(message.trace).then(sendResponse);
    return true;
  }

  if (message?.type === 'GET_OPEN_STATUS') {
    getOpenStatus().then(sendResponse);
    return true;
  }

  return false;
});

async function openTraceInEditor(trace) {
  const settings = await chrome.storage.sync.get({ urlTemplate: DEFAULT_OPEN_URL_TEMPLATE });
  const url = createOpenUrl(trace, {
    urlTemplate: settings.urlTemplate || DEFAULT_OPEN_URL_TEMPLATE
  });

  try {
    await sendNativeMessage({ type: 'OPEN_URL', url });
    return { ok: true, method: 'native', url };
  } catch (nativeError) {
    return {
      ok: false,
      method: 'native',
      url,
      error: nativeError instanceof Error ? nativeError.message : String(nativeError)
    };
  }
}

async function getOpenStatus() {
  try {
    await sendNativeMessage({ type: 'PING' });
    return { native: true };
  } catch (error) {
    return {
      native: false,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

function sendNativeMessage(message) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendNativeMessage(NATIVE_HOST, message, (response) => {
      const runtimeError = chrome.runtime.lastError;
      if (runtimeError) {
        reject(new Error(runtimeError.message));
        return;
      }

      if (!response?.ok) {
        reject(new Error(response?.error || 'Native opener failed.'));
        return;
      }

      resolve(response);
    });
  });
}

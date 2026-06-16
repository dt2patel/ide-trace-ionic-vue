import {
  getOpenStatus as getSharedOpenStatus,
  openTraceInEditor as openSharedTraceInEditor
} from './shared/open-trace.js';
import { DEFAULT_OPEN_URL_TEMPLATE } from './shared/source-url.js';

const MENU_ID = 'open-ionic-vue-source';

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
      console.warn('IDE Trace could not open source.', result.error);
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

  return openSharedTraceInEditor(trace, {
    urlTemplate: settings.urlTemplate || DEFAULT_OPEN_URL_TEMPLATE
  });
}

async function getOpenStatus() {
  return getSharedOpenStatus();
}

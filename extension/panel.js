import { DEFAULT_OPEN_URL_TEMPLATE } from './shared/source-url.js';

const VSCODE_OPEN_URL_TEMPLATE = 'vscode://file/{encodedFile}:{line}:{column}';
const TRACE_EXPRESSION = `(() => {
  const fileAttr = 'data-ide-trace-file';
  const lineAttr = 'data-ide-trace-line';
  const columnAttr = 'data-ide-trace-column';
  const componentAttr = 'data-ide-trace-component';

  function elementFromNode(node) {
    if (!node) return null;
    if (node.nodeType === Node.ELEMENT_NODE) return node;
    return node.parentElement || null;
  }

  function findTrace(node) {
    let current = elementFromNode(node);

    while (current) {
      if (current.hasAttribute && current.hasAttribute(fileAttr)) {
        return current;
      }

      if (current.parentElement) {
        current = current.parentElement;
        continue;
      }

      const root = current.getRootNode && current.getRootNode();
      current = root && root.host ? root.host : null;
    }

    return null;
  }

  const selected = elementFromNode($0);
  const traced = findTrace(selected);

  if (!traced) {
    return {
      node: selected ? selected.tagName.toLowerCase() : null,
      trace: null
    };
  }

  return {
    node: selected ? selected.tagName.toLowerCase() : null,
    tracedNode: traced.tagName.toLowerCase(),
    trace: {
      file: traced.getAttribute(fileAttr),
      line: Number(traced.getAttribute(lineAttr)),
      column: Number(traced.getAttribute(columnAttr) || '1'),
      component: traced.getAttribute(componentAttr)
    }
  };
})()`;

const elements = {
  node: document.querySelector('#node'),
  file: document.querySelector('#file'),
  position: document.querySelector('#position'),
  message: document.querySelector('#message'),
  openerStatus: document.querySelector('#opener-status'),
  open: document.querySelector('#open'),
  urlTemplate: document.querySelector('#url-template'),
  useAntigravity: document.querySelector('#use-antigravity'),
  useVsCode: document.querySelector('#use-vscode')
};

let currentTrace = null;

init();

async function init() {
  const settings = await readSettings();
  elements.urlTemplate.value = settings.urlTemplate;

  elements.urlTemplate.addEventListener('change', async () => {
    await chrome.storage.sync.set({ urlTemplate: elements.urlTemplate.value || DEFAULT_OPEN_URL_TEMPLATE });
  });
  elements.useAntigravity.addEventListener('click', () => setTemplate(DEFAULT_OPEN_URL_TEMPLATE));
  elements.useVsCode.addEventListener('click', () => setTemplate(VSCODE_OPEN_URL_TEMPLATE));
  elements.open.addEventListener('click', openCurrentTrace);

  chrome.devtools.panels.elements.onSelectionChanged.addListener(refreshSelection);
  await refreshOpenStatus();
  await refreshSelection();
}

async function refreshSelection() {
  const result = await evalInInspectedWindow(TRACE_EXPRESSION);
  currentTrace = result?.trace ?? null;

  if (!currentTrace) {
    elements.node.textContent = result?.node ? `<${result.node}>` : 'No selected node';
    elements.file.textContent = 'Select a traced element in Elements.';
    elements.position.textContent = '--';
    elements.message.textContent = 'No source trace found on this node.';
    elements.open.disabled = true;
    return;
  }

  const nodeLabel = result.tracedNode && result.tracedNode !== result.node
    ? `<${result.node}> via <${result.tracedNode}>`
    : `<${result.node}>`;
  elements.node.textContent = nodeLabel;
  elements.file.textContent = currentTrace.file;
  elements.position.textContent = `${currentTrace.line}:${currentTrace.column}`;
  elements.message.textContent = 'Ready.';
  elements.open.disabled = false;
}

async function openCurrentTrace() {
  if (!currentTrace) return;

  try {
    elements.open.disabled = true;
    elements.message.textContent = 'Opening...';
    const result = await sendRuntimeMessage({ type: 'OPEN_TRACE', trace: currentTrace });
    elements.message.textContent = result.method === 'server'
      ? 'Opened through app server.'
      : 'Opened through native host.';
    await refreshOpenStatus();
  } catch (error) {
    elements.message.textContent = error instanceof Error ? error.message : String(error);
  } finally {
    elements.open.disabled = !currentTrace;
  }
}

async function setTemplate(template) {
  elements.urlTemplate.value = template;
  await chrome.storage.sync.set({ urlTemplate: template });
}

function readSettings() {
  return chrome.storage.sync
    .get({ urlTemplate: DEFAULT_OPEN_URL_TEMPLATE })
    .then((settings) => ({
      urlTemplate: settings.urlTemplate || DEFAULT_OPEN_URL_TEMPLATE
    }));
}

async function refreshOpenStatus() {
  const status = await sendRuntimeMessage({ type: 'GET_OPEN_STATUS' }).catch((error) => ({
    native: false,
    error: error instanceof Error ? error.message : String(error)
  }));

  elements.openerStatus.classList.remove('status-native', 'status-browser', 'status-pending', 'status-error');

  if (status.server) {
    elements.openerStatus.textContent = 'Server';
    elements.openerStatus.classList.add('status-native');
    return;
  }

  if (status.native) {
    elements.openerStatus.textContent = 'Native';
    elements.openerStatus.classList.add('status-native');
    return;
  }

  elements.openerStatus.textContent = 'Browser';
  elements.openerStatus.classList.add('status-browser');
}

function evalInInspectedWindow(expression) {
  return new Promise((resolve, reject) => {
    chrome.devtools.inspectedWindow.eval(expression, (result, exceptionInfo) => {
      if (exceptionInfo?.isException) {
        reject(new Error(exceptionInfo.value || exceptionInfo.description || 'Unable to inspect selected node.'));
        return;
      }
      resolve(result);
    });
  });
}

function sendRuntimeMessage(message) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      if (response?.ok === false) {
        reject(new Error(response.error || 'Request failed.'));
        return;
      }
      resolve(response || {});
    });
  });
}

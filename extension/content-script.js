const TRACE_FILE_ATTR = 'data-ide-trace-file';
const TRACE_LINE_ATTR = 'data-ide-trace-line';
const TRACE_COLUMN_ATTR = 'data-ide-trace-column';
const TRACE_COMPONENT_ATTR = 'data-ide-trace-component';

let lastContextTrace = null;

document.addEventListener('contextmenu', (event) => {
  const target = event.composedPath?.()[0] || event.target;
  lastContextTrace = readTrace(target);
}, true);

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'GET_LAST_CONTEXT_TRACE') return false;
  sendResponse({ trace: lastContextTrace });
  return true;
});

function readTrace(node) {
  const traced = findTrace(node);
  if (!traced) return null;

  return {
    file: traced.getAttribute(TRACE_FILE_ATTR),
    line: Number(traced.getAttribute(TRACE_LINE_ATTR)),
    column: Number(traced.getAttribute(TRACE_COLUMN_ATTR) || '1'),
    component: traced.getAttribute(TRACE_COMPONENT_ATTR),
    tag: traced.tagName.toLowerCase()
  };
}

function findTrace(node) {
  let current = elementFromNode(node);

  while (current) {
    if (current.hasAttribute?.(TRACE_FILE_ATTR)) return current;

    if (current.parentElement) {
      current = current.parentElement;
      continue;
    }

    const root = current.getRootNode?.();
    current = root?.host || null;
  }

  return null;
}

function elementFromNode(node) {
  if (!node) return null;
  if (node.nodeType === Node.ELEMENT_NODE) return node;
  return node.parentElement || null;
}

const ALLOWED_EDITOR_PROTOCOLS = new Set(['antigravity-ide:', 'vscode:']);

export function isAllowedEditorUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ALLOWED_EDITOR_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

export function createOpenArgs(url: string): [string, string[]] {
  if (!isAllowedEditorUrl(url)) {
    throw new Error('Unsupported editor URL.');
  }

  return ['/usr/bin/open', [url]];
}

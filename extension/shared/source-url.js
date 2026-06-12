export const DEFAULT_OPEN_URL_TEMPLATE = 'antigravity-ide://file/{encodedFile}:{line}:{column}';

export function createOpenUrl(trace, options = {}) {
  const file = assertSourceValue(trace?.file, 'file');
  const line = normalizePositiveInteger(trace?.line, 'line');
  const column = normalizePositiveInteger(trace?.column ?? 1, 'column');
  const template = options.urlTemplate || DEFAULT_OPEN_URL_TEMPLATE;
  const encodedFile = encodeFilePath(file).replace(/^\/+/, '');

  return template
    .replaceAll('{file}', file)
    .replaceAll('{encodedFile}', encodedFile)
    .replaceAll('{line}', String(line))
    .replaceAll('{column}', String(column));
}

export function encodeFilePath(file) {
  return file
    .split('/')
    .map((segment, index) => {
      if (index === 0 && segment === '') return '';
      return encodeURIComponent(segment);
    })
    .join('/');
}

function assertSourceValue(value, fieldName) {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Missing source ${fieldName}.`);
  }
  return value;
}

function normalizePositiveInteger(value, fieldName) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) {
    throw new Error(`Invalid source ${fieldName}.`);
  }
  return number;
}

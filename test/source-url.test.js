import { describe, expect, it } from 'vitest';
import { createOpenUrl, DEFAULT_OPEN_URL_TEMPLATE } from '../extension/shared/source-url.js';

describe('createOpenUrl', () => {
  it('builds an Antigravity IDE URL by default', () => {
    expect(
      createOpenUrl({
        file: '/Users/adityapatel/Documents/GitHub/app/src/views/Orders.vue',
        line: 42,
        column: 9
      })
    ).toBe('antigravity-ide://file/Users/adityapatel/Documents/GitHub/app/src/views/Orders.vue:42:9');
  });

  it('encodes path segments without flattening slashes', () => {
    expect(
      createOpenUrl({
        file: '/Users/adityapatel/Documents/GitHub/my app/src/views/Order Detail.vue',
        line: 7,
        column: 3
      })
    ).toBe('antigravity-ide://file/Users/adityapatel/Documents/GitHub/my%20app/src/views/Order%20Detail.vue:7:3');
  });

  it('supports custom URL templates for other IDEs', () => {
    expect(
      createOpenUrl(
        {
          file: '/tmp/src/App.vue',
          line: 5,
          column: 1
        },
        {
          urlTemplate: 'vscode://file/{encodedFile}:{line}:{column}'
        }
      )
    ).toBe('vscode://file/tmp/src/App.vue:5:1');
  });

  it('exports the default template for the extension settings UI', () => {
    expect(DEFAULT_OPEN_URL_TEMPLATE).toBe('antigravity-ide://file/{encodedFile}:{line}:{column}');
  });
});

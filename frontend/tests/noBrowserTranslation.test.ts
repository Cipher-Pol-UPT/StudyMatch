import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// a browser translating the page rewrites the text React keeps track of and the app goes blank (#480)
describe('browser translation', () => {
  it('the page tells the browser not to translate it', () => {
    const page = new DOMParser().parseFromString(readFileSync(resolve(__dirname, '../index.html'), 'utf8'), 'text/html');

    expect(page.documentElement.getAttribute('translate')).toBe('no');
    expect(page.querySelector('meta[name="google"]')?.getAttribute('content')).toBe('notranslate');
  });
});

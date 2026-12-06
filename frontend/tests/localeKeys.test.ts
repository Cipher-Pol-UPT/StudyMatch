import { describe, expect, it } from 'vitest';
import i18n from '../src/i18n';
import { LANGUAGES } from '../src/i18n/language';

function stringsByKey(bundle: object, prefix = ''): Record<string, string> {
  return Object.fromEntries(Object.entries(bundle).flatMap(([key, value]) => {
    const name = `${prefix}${key}`;
    return typeof value === 'string' ? [[name, value]] : Object.entries(stringsByKey(value, `${name}.`));
  }));
}

describe('app translation resources', () => {
  const english = stringsByKey(i18n.getResourceBundle('en', 'translation'));
  const keys = Object.keys(english).sort();

  it.each(LANGUAGES)('$label has the same translation keys as English', ({ value }) => {
    const bundle = stringsByKey(i18n.getResourceBundle(value, 'translation'));
    expect(Object.keys(bundle).sort()).toEqual(keys);
    expect(keys.filter(key => english[key].trim() && !bundle[key].trim())).toEqual([]);
  });

  it.each(['es', 'fr', 'de', 'it', 'nl'])('%s keeps the English interpolation variables and markup', value => {
    const bundle = stringsByKey(i18n.getResourceBundle(value, 'translation'));
    const tokens = (text: string) => (text.match(/\{\{[^{}]+\}\}|<\/?b>|\$t\([^)]+\)/g) ?? []).sort();
    expect(keys.filter(key =>
      bundle[key] === undefined || JSON.stringify(tokens(bundle[key])) !== JSON.stringify(tokens(english[key])),
    )).toEqual([]);
  });
});

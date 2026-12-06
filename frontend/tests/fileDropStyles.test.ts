import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '../src');

// every stylesheet under src. the CSS is global, so a rule for .sm-drop anywhere reaches every FileDrop
const stylesheets = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter(path => path.endsWith('.css'));

// .sm-drop itself, not .sm-drop-wrap or .sm-drop__hint
const FILE_DROP_CLASS = /\.sm-drop(?![\w-])/;

describe('FileDrop styles', () => {
  it("only FileDrop's own stylesheet styles .sm-drop, so another overlay can't cover it or stop clicks again (#649)", () => {
    const styling = stylesheets.filter(path => FILE_DROP_CLASS.test(readFileSync(join(SRC, path), 'utf8')));

    expect(styling.map(path => path.split('\\').join('/'))).toEqual(['studymatch-ui/components/inputs/inputs.css']);
  });
});

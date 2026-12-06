import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { DARK_PALETTE, LIGHT_PALETTE, Logo, NOTE_COLORS, StudyMatchProvider, ThemeEditor, ThemeSwitcher, THEME_STORAGE_KEY, buildTheme, readThemeSettings, type ThemeSettings } from '../src/studymatch-ui';
import { contrast, parseColour, toHsl, type Rgba } from '../src/studymatch-ui/themes/colour';
import { DEFAULT_THEME, GLASS, HUE_RANGE, LIGHTNESS_RANGE, READABILITY_RULES, SATURATION_RANGE, TEXT_RATIO, THEME_PRESETS, worstContrast } from '../src/studymatch-ui/themes/themes';

const root = document.documentElement;
const token = (name: string) => root.style.getPropertyValue(name);
const saved = () => JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) ?? 'null') as ThemeSettings | null;
const hslOf = (colour: string) => toHsl(parseColour(colour)!);

let themeColor: HTMLMetaElement;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  localStorage.clear();
  root.removeAttribute('style');
  root.removeAttribute('data-sm-mode');
  themeColor = document.createElement('meta');
  themeColor.name = 'theme-color';
  themeColor.content = '#ffffff';
  document.head.append(themeColor);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  root.removeAttribute('style');
  root.removeAttribute('data-sm-mode');
  themeColor.remove();
});

describe('theme from hue, saturation and lightness, like TweakCN (#557)', () => {
  it('keeps StudyMatch\'s own colours at the default, light and dark', () => {
    // Arrange
    const ruled = new Set<string>([...READABILITY_RULES.flatMap((rule) => [rule.text, ...rule.on]), ...GLASS.map(([glass]) => glass)]);

    // Act
    const light = buildTheme(DEFAULT_THEME);
    const dark = buildTheme({ ...DEFAULT_THEME, mode: 'dark' });

    // Assert: only colours the safety net had to fix may differ from the palette, the glass included (#570)
    for (const [palette, theme] of [[LIGHT_PALETTE, light], [DARK_PALETTE, dark]] as const) {
      for (const [name, value] of Object.entries(palette)) {
        if (!ruled.has(name)) expect(theme[name as keyof typeof theme], name).toBe(value);
      }
      expect(theme['--sm-violet']).toBe(palette['--sm-violet']);
      expect(theme['--sm-text']).toBe(palette['--sm-text']);
      expect(theme['--sm-canvas']).toBe(palette['--sm-canvas']);
    }
  });

  it('keeps every text at least 4.5:1 (icons 3:1) at the limits of every slider and in between', () => {
    // Arrange: each range's limits, one step inside them and some points in between
    const points = ({ min, max, step }: { min: number; max: number; step: number }) => [min, min + step, 0.5, 0.8, 1, 1.2, 1.6, max - step, max];
    const failures: string[] = [];

    // Act
    for (const mode of ['light', 'dark'] as const)
      for (const hue of [HUE_RANGE.min, -135, -90, -45, 0, 45, 90, 135, HUE_RANGE.max])
        for (const saturation of points(SATURATION_RANGE))
          for (const lightness of points(LIGHTNESS_RANGE)) {
            const theme = buildTheme({ hue, saturation, lightness, mode });
            for (const rule of READABILITY_RULES) {
              const ratio = worstContrast(parseColour(theme[rule.text])!, rule.on.map((name) => theme[name]));
              if (ratio < (rule.ratio ?? TEXT_RATIO)) failures.push(`${mode} ${hue} ${saturation} ${lightness}: ${rule.text} ${ratio.toFixed(3)}`);
            }
          }

    // Assert
    expect(failures).toEqual([]);
  }, 20_000); // 1458 themes, past the default 5 s on CI with coverage

  it('switches the text on the accent to dark when the accent gets too light for white', () => {
    // Act
    const theme = buildTheme({ ...DEFAULT_THEME, lightness: 1.5 });

    // Assert
    expect(theme['--sm-on-accent']).toBe('#000000');
    expect(worstContrast(parseColour('#000000')!, [theme['--sm-violet'], theme['--sm-violet-press']])).toBeGreaterThanOrEqual(TEXT_RATIO);
  });

  it.each(['light', 'dark'] as const)('keeps note papers and their shades when changing lightness in %s mode', (mode) => {
    const settings = { ...DEFAULT_THEME, mode };
    const standard = buildTheme(settings);
    const papers = NOTE_COLORS.flatMap(colour => [`--sm-note-${colour}`, `--sm-note-${colour}-shade`] as const);
    const lightnesses = [...THEME_PRESETS.filter(preset => ['dimmer', 'brighter'].includes(preset.id)).map(preset => preset.lightness),
      0.53, LIGHTNESS_RANGE.min, LIGHTNESS_RANGE.max];

    for (const lightness of lightnesses) {
      const theme = buildTheme({ ...settings, lightness });
      for (const paper of papers) expect(theme[paper], `${paper} at ${lightness}`).toBe(standard[paper]);
      expect(worstContrast(parseColour(theme['--sm-note-ink'])!, papers.map(paper => theme[paper]))).toBeGreaterThanOrEqual(TEXT_RATIO);
      expect(theme['--sm-violet']).not.toBe(standard['--sm-violet']);
    }
  });

  it('keeps the check on a done step readable on its green, and turns it light when the green gets dark', () => {
    // Act
    const light = buildTheme(DEFAULT_THEME);
    const dark = buildTheme({ ...DEFAULT_THEME, mode: 'dark' });
    const dimmed = buildTheme({ ...DEFAULT_THEME, lightness: 0.4 });

    // Assert
    for (const theme of [light, dark, dimmed]) {
      expect(worstContrast(parseColour(theme['--sm-on-exec'])!, [theme['--sm-exec']])).toBeGreaterThanOrEqual(TEXT_RATIO);
    }
    expect(light['--sm-on-exec']).toBe(LIGHT_PALETTE['--sm-on-exec']);
    expect(dimmed['--sm-on-exec']).toBe('#ffffff');
  });

  it('keeps the text on every see-through colour at 4.5:1 over whatever is under it, at the slider limits', () => {
    // Arrange: the glass on top of a backdrop, the colour the bar really shows
    const over = (glass: Rgba, backdrop: Rgba) => {
      const mix = (channel: 'r' | 'g' | 'b') => glass[channel] * glass.a + backdrop[channel] * (1 - glass.a);
      return { r: mix('r'), g: mix('g'), b: mix('b'), a: 1 };
    };
    const solid = (r: number, g: number, b: number) => ({ r, g, b, a: 1 });
    const failures: string[] = [];

    // Act: black, white, grey, the three primaries and the text's own colour, the worst thing to scroll under it.
    // Manu's cases (Light at lightness 0.2, with hue 0 and saturation 1, and with hue 120 and saturation 2) are in here
    for (const mode of ['light', 'dark'] as const)
      for (const hue of [HUE_RANGE.min, 0, 120, HUE_RANGE.max])
        for (const saturation of [SATURATION_RANGE.min, 1, SATURATION_RANGE.max])
          for (const lightness of [LIGHTNESS_RANGE.min, 1, LIGHTNESS_RANGE.max]) {
            const theme = buildTheme({ hue, saturation, lightness, mode });
            for (const [glassToken, , texts] of GLASS)
              for (const textToken of texts) {
                const glass = parseColour(theme[glassToken])!;
                const text = parseColour(theme[textToken])!;
                const backdrops = [solid(0, 0, 0), solid(255, 255, 255), solid(128, 128, 128), solid(255, 0, 0), solid(0, 255, 0), solid(0, 0, 255), text];
                const ratio = Math.min(...backdrops.map((backdrop) => contrast(text, over(glass, backdrop))));
                if (ratio < TEXT_RATIO) failures.push(`${mode} ${hue} ${saturation} ${lightness}: ${textToken} on ${glassToken} ${ratio.toFixed(2)}`);
              }
          }

    // Assert
    expect(failures).toEqual([]);
  });

  it('only uses see-through colours in the CSS that the theme checks', () => {
    // Arrange
    const checked = new Set<string>(GLASS.map(([glass]) => glass));
    const source = resolve(__dirname, '../src');
    const css = readdirSync(source, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.css'))
      .map((file) => readFileSync(resolve(source, file), 'utf8')).join('\n');

    // Act
    const used = new Set(css.match(/--sm-glass[\w-]*/g));

    // Assert: the headers are in there again (#570)
    expect(used).toContain('--sm-glass-canvas');
    expect([...used].filter((token) => !checked.has(token))).toEqual([]);
  });

  it('leaves white, black and pure greys alone at any slider position', () => {
    // Arrange: the far end of every slider
    const extremes = { hue: HUE_RANGE.max, saturation: SATURATION_RANGE.max, lightness: LIGHTNESS_RANGE.min, mode: 'light' as const };

    // Act
    const theme = buildTheme(extremes);

    // Assert
    expect(theme['--sm-surface']).toBe('#ffffff');
    expect(theme['--sm-text']).toBe('#000000');
    // still white glass, at least as opaque as the palette's, more when the text on it needs it (#570)
    expect(parseColour(theme['--sm-glass'])).toMatchObject({ r: 255, g: 255, b: 255 });
    expect(parseColour(theme['--sm-glass'])!.a).toBeGreaterThanOrEqual(0.78);
    expect(theme['--sm-gray-900']).toBe('#111111');
  });

  it('turns theme accent colours by the same angle', () => {
    // Act
    const theme = buildTheme({ ...DEFAULT_THEME, hue: 120 });

    // Assert
    for (const name of ['--sm-violet', '--sm-mesh-2', '--sm-creative'] as const) {
      const turned = (hslOf(LIGHT_PALETTE[name]).h + 120) % 360;
      expect(Math.abs(hslOf(theme[name]).h - turned)).toBeLessThan(2);
    }
  });

  it.each(['light', 'dark'] as const)('keeps status colours in their original hue across presets and custom settings in %s mode', (mode) => {
    const palette = mode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
    const statusTokens = [
      '--sm-danger', '--sm-danger-press', '--sm-danger-text', '--sm-danger-ink', '--sm-danger-50', '--sm-danger-100', '--sm-toast-danger',
      '--sm-success', '--sm-success-text', '--sm-success-ink', '--sm-success-50',
      '--sm-warning', '--sm-warning-ink', '--sm-warning-50', '--sm-toast-warning',
    ] as const;
    const custom = { id: 'custom pink hue', hue: 90, saturation: 0.7, lightness: 1.15 };
    for (const preset of [...THEME_PRESETS, custom]) {
      const theme = buildTheme({ ...preset, mode });
      for (const name of statusTokens) {
        const colour = hslOf(theme[name]);
        const hueDifference = Math.abs(colour.h - hslOf(palette[name]).h);
        const label = `${preset.id} ${name}`;
        expect(colour.s, label).toBeGreaterThan(0);
        expect(Math.min(hueDifference, 360 - hueDifference), label).toBeLessThan(12);
      }
      for (const rule of READABILITY_RULES) {
        expect(worstContrast(parseColour(theme[rule.text])!, rule.on.map((name) => theme[name])), `${preset.id} ${rule.text}`)
          .toBeGreaterThanOrEqual(rule.ratio ?? TEXT_RATIO);
      }
    }
  });

  it('turns every colour of a gradient, keeping each one\'s transparency', () => {
    // Act
    const theme = buildTheme({ ...DEFAULT_THEME, hue: 180 });

    // Assert
    expect(theme['--sm-grad-brand']).toMatch(/^linear-gradient\(135deg, #[0-9a-f]{6} 0%, #[0-9a-f]{6} 45%, #[0-9a-f]{6} 100%\)$/);
    expect(theme['--sm-grad-brand']).not.toBe(LIGHT_PALETTE['--sm-grad-brand']);
    expect(theme['--sm-violet-a12']).toMatch(/, 0\.12\)$/);
  });

  it('makes the colours grey when the saturation is 0', () => {
    // Act
    const theme = buildTheme({ ...DEFAULT_THEME, saturation: SATURATION_RANGE.min });

    // Assert
    expect(hslOf(theme['--sm-violet']).s).toBe(0);
    expect(hslOf(theme['--sm-mesh-3']).s).toBe(0);
  });

  it('never takes a colour\'s lightness under 10%, like TweakCN', () => {
    // Act: the ink is about 9% light, the violet about 60%
    const theme = buildTheme({ ...DEFAULT_THEME, lightness: LIGHTNESS_RANGE.min });

    // Assert
    expect(hslOf(theme['--sm-ink']).l).toBeCloseTo(0.1, 2);
    expect(hslOf(theme['--sm-violet']).l).toBeCloseTo(hslOf(LIGHT_PALETTE['--sm-violet']).l * LIGHTNESS_RANGE.min, 2);
  });

  it('reads saved values safely: old theme ids, bad JSON and values out of range', () => {
    // Act + Assert
    expect(readThemeSettings('wine-night')).toEqual(DEFAULT_THEME);
    expect(readThemeSettings('{not json')).toEqual(DEFAULT_THEME);
    expect(readThemeSettings(JSON.stringify({ hue: 500, saturation: -1, lightness: 9, mode: 'sepia' })))
      .toEqual({ hue: HUE_RANGE.max, saturation: SATURATION_RANGE.min, lightness: LIGHTNESS_RANGE.max, mode: 'light' });
    expect(readThemeSettings(JSON.stringify({ hue: -40, mode: 'dark' }))).toEqual({ ...DEFAULT_THEME, hue: -40, mode: 'dark' });
  });

  it('writes the colours on the page and the browser bar when the app starts', () => {
    // Act
    render(<StudyMatchProvider><span /></StudyMatchProvider>);

    // Assert
    expect(token('--sm-violet')).toBe('#4a3df5');
    expect(token('--sm-art-filter')).toBe('hue-rotate(0deg) saturate(1)');
    expect(token('--sm-logo-box')).toBe('#000000');
    expect(root.getAttribute('data-sm-mode')).toBe('light');
    expect(themeColor.content).toBe('#f6f6fb');
  });

  it('follows the sliders and remembers them after the app starts again', () => {
    // Arrange
    const first = render(<StudyMatchProvider><ThemeEditor /></StudyMatchProvider>);

    // Act
    fireEvent.change(screen.getByRole('slider', { name: 'Hue' }), { target: { value: '90' } });
    fireEvent.change(screen.getByRole('slider', { name: 'Saturation' }), { target: { value: '1.5' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    const violet = token('--sm-violet');
    first.unmount();
    root.removeAttribute('style');
    render(<StudyMatchProvider><ThemeEditor /></StudyMatchProvider>);

    // Assert
    expect(saved()).toEqual({ hue: 90, saturation: 1.5, lightness: 1, mode: 'dark' });
    expect(violet).not.toBe(DARK_PALETTE['--sm-violet']);
    expect(token('--sm-violet')).toBe(violet);
    expect(root.getAttribute('data-sm-mode')).toBe('dark');
    expect((screen.getByRole('spinbutton', { name: 'Hue' }) as HTMLInputElement).value).toBe('90');
  });

  it('the logo and the stickers stay as drawn, the achievements follow the hue but not the lightness (#668)', () => {
    // Arrange
    render(<StudyMatchProvider><ThemeEditor /><Logo /></StudyMatchProvider>);

    // Act
    fireEvent.change(screen.getByRole('slider', { name: 'Hue' }), { target: { value: '120' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Lightness' }), { target: { value: '1.2' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));

    // Assert
    expect(token('--sm-logo-box')).toBe(DARK_PALETTE['--sm-inverse']);
    expect(token('--sm-art-filter')).toBe('hue-rotate(120deg) saturate(1)');
    const dots = Array.from(screen.getByRole('img', { name: 'StudyMatch' }).querySelectorAll('i')).map(dot => dot.style.background);
    expect(dots).toEqual(['rgb(122, 107, 255)', 'rgb(42, 159, 214)', 'rgb(235, 104, 52)', 'rgb(27, 175, 122)']);
    const stickers = readFileSync(resolve(__dirname, '../src/studymatch-ui/stickers/stickers.css'), 'utf8');
    const chat = readFileSync(resolve(__dirname, '../src/studymatch-ui/blocks/chat/chat.css'), 'utf8');
    expect(stickers).not.toContain('--sm-art-filter');
    expect(chat).not.toContain('--sm-art-filter');
  });

  it('takes a typed value, kept inside the slider\'s range', () => {
    // Arrange
    render(<StudyMatchProvider><ThemeEditor /></StudyMatchProvider>);

    // Act
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Hue' }), { target: { value: '45' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Lightness' }), { target: { value: '7' } });

    // Assert
    expect(saved()).toEqual({ ...DEFAULT_THEME, hue: 45, lightness: LIGHTNESS_RANGE.max });
    expect((screen.getByRole('slider', { name: 'Hue' }) as HTMLInputElement).value).toBe('45');
  });

  it('applies TweakCN\'s presets and marks the one in use', () => {
    // Arrange
    render(<StudyMatchProvider><ThemeEditor /></StudyMatchProvider>);
    const more = screen.getByRole('button', { name: 'Show more presets' });

    // Act
    fireEvent.click(more);
    fireEvent.click(screen.getByRole('button', { name: 'Grayscale' }));

    // Assert
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(saved()).toEqual({ ...DEFAULT_THEME, saturation: 0 });
    expect(screen.getByRole('button', { name: 'Grayscale' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Muted' }).getAttribute('aria-pressed')).toBe('false');
    expect(screen.getAllByRole('button', { name: /^(Hue|Grayscale|Muted|Vibrant|Dimmer|Brighter|H\()/ })).toHaveLength(15);
  });

  it('goes back to StudyMatch\'s colours with Restore defaults', () => {
    // Arrange
    render(<StudyMatchProvider><ThemeSwitcher /></StudyMatchProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Appearance' }));
    fireEvent.change(screen.getByRole('slider', { name: 'Lightness' }), { target: { value: '0.6' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Restore defaults' }));

    // Assert
    expect(saved()).toEqual(DEFAULT_THEME);
    expect(token('--sm-violet')).toBe(LIGHT_PALETTE['--sm-violet']);
    expect(root.getAttribute('data-sm-mode')).toBe('light');
    expect(screen.getByRole('radio', { name: 'Light' }).getAttribute('aria-checked')).toBe('true');
  });

  it('opens again after switching between light and dark and pressing Done', async () => {
    // Arrange
    render(<StudyMatchProvider><ThemeSwitcher /></StudyMatchProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Appearance' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(document.querySelector('.sm-scrim')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Appearance' }));

    // Assert
    expect(screen.getByRole('dialog', { name: 'Appearance' })).toBeTruthy();
  });

  it('still applies the sliders for the session when storage is blocked', () => {
    // Arrange
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage is blocked', 'SecurityError');
    });
    render(<StudyMatchProvider><ThemeEditor /></StudyMatchProvider>);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));

    // Assert
    expect(root.getAttribute('data-sm-mode')).toBe('dark');
    expect(themeColor.content).toBe(DARK_PALETTE['--sm-canvas']);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });
});

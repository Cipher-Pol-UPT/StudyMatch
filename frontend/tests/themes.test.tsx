import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { DARK_PALETTE, LIGHT_PALETTE, StudyMatchProvider, ThemeEditor, ThemeSwitcher, THEME_STORAGE_KEY, buildTheme, readThemeSettings, type ThemeSettings } from '../src/studymatch-ui';
import { parseColour, toHsl } from '../src/studymatch-ui/themes/colour';
import { DEFAULT_THEME, HUE_RANGE, LIGHTNESS_RANGE, READABILITY_RULES, SATURATION_RANGE, TEXT_RATIO, worstContrast } from '../src/studymatch-ui/themes/themes';

const root = document.documentElement;
const token = (name: string) => root.style.getPropertyValue(name);
const saved = () => JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) ?? 'null') as ThemeSettings | null;
const hueOf = (colour: string) => toHsl(parseColour(colour)!).h;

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

describe('theme from hue, saturation and lightness (#557)', () => {
  it('keeps StudyMatch\'s own colours at the default, light and dark', () => {
    // Arrange
    const ruled = new Set(READABILITY_RULES.flatMap((rule) => [rule.text, ...rule.on]));

    // Act
    const light = buildTheme(DEFAULT_THEME);
    const dark = buildTheme({ ...DEFAULT_THEME, mode: 'dark' });

    // Assert: only colours a readability rule had to fix may differ from the palette
    for (const [palette, theme] of [[LIGHT_PALETTE, light], [DARK_PALETTE, dark]] as const) {
      for (const [name, value] of Object.entries(palette)) {
        if (!ruled.has(name as keyof typeof palette)) expect(theme[name as keyof typeof theme], name).toBe(value);
      }
      expect(theme['--sm-violet']).toBe(palette['--sm-violet']);
      expect(theme['--sm-text']).toBe(palette['--sm-text']);
      expect(theme['--sm-canvas']).toBe(palette['--sm-canvas']);
    }
  });

  it('keeps every text at least 4.5:1 (icons 3:1) at the limits of every slider and in between', () => {
    // Arrange: each range's limits, one step inside them and the middle
    const points = ({ min, max, step }: { min: number; max: number; step: number }) => [min, min + step, (min + max) / 2, 1, max - step, max];
    const failures: string[] = [];

    // Act
    for (const mode of ['light', 'dark'] as const)
      for (const hue of [HUE_RANGE.min, -90, 0, 45, 135, HUE_RANGE.max])
        for (const saturation of points(SATURATION_RANGE))
          for (const lightness of points(LIGHTNESS_RANGE)) {
            const theme = buildTheme({ hue, saturation, lightness, mode });
            for (const rule of READABILITY_RULES) {
              const ratio = worstContrast(parseColour(theme[rule.text])!, rule.on.map((name) => theme[name]));
              if (ratio < (rule.ratio ?? TEXT_RATIO)) failures.push(`${mode} ${hue} ${saturation} ${lightness}: ${rule.text} ${ratio.toFixed(2)}`);
            }
          }

    // Assert
    expect(failures).toEqual([]);
  });

  it('turns every colour by the same angle', () => {
    // Act
    const theme = buildTheme({ ...DEFAULT_THEME, hue: 120 });

    // Assert
    for (const name of ['--sm-violet', '--sm-mesh-2', '--sm-creative'] as const) {
      const turned = (hueOf(LIGHT_PALETTE[name]) + 120) % 360;
      expect(Math.abs(hueOf(theme[name]) - turned)).toBeLessThan(2);
    }
  });

  it('makes the colours grey when the saturation is 0', () => {
    // Act
    const theme = buildTheme({ ...DEFAULT_THEME, saturation: SATURATION_RANGE.min });

    // Assert
    expect(toHsl(parseColour(theme['--sm-violet'])!).s).toBe(0);
    expect(toHsl(parseColour(theme['--sm-mesh-3'])!).s).toBe(0);
  });

  it('switches the text on the accent to dark when the accent gets too light for white', () => {
    // Act
    const theme = buildTheme({ ...DEFAULT_THEME, lightness: 1.5 });

    // Assert
    expect(theme['--sm-on-accent']).toBe('#000000');
    expect(worstContrast(parseColour('#000000')!, [theme['--sm-violet'], theme['--sm-violet-press']])).toBeGreaterThanOrEqual(TEXT_RATIO);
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
    expect(token('--sm-art-filter')).toBe('hue-rotate(0deg) saturate(1) brightness(1)');
    expect(root.getAttribute('data-sm-mode')).toBe('light');
    expect(themeColor.content).toBe('#f6f6fb');
  });

  it('follows the sliders and remembers them after the app starts again', () => {
    // Arrange
    const first = render(<StudyMatchProvider><ThemeEditor /></StudyMatchProvider>);

    // Act
    fireEvent.change(screen.getByLabelText('Hue'), { target: { value: '90' } });
    fireEvent.change(screen.getByLabelText('Saturation'), { target: { value: '1.5' } });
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
    expect(screen.getByText('+90°')).toBeTruthy();
    expect(screen.getByText('1.50×')).toBeTruthy();
  });

  it('goes back to StudyMatch\'s colours with Restore defaults', () => {
    // Arrange
    render(<StudyMatchProvider><ThemeSwitcher /></StudyMatchProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Appearance' }));
    fireEvent.change(screen.getByLabelText('Lightness'), { target: { value: '0.6' } });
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

import { COLOUR, formatColour, parseColour, shiftColour, type Rgba } from './colour';
import { DARK_PALETTE, LIGHT_PALETTE, type Palette } from './palette';

// The theme is StudyMatch's palette turned by three sliders, like TweakCN's HSL adjustments (#557)
export type ThemeMode = 'light' | 'dark';
export interface ThemeSettings {
  hue: number; // degrees every colour turns, -180 to 180
  saturation: number; // multiplier, 1 keeps it
  lightness: number; // multiplier, 1 keeps it
  mode: ThemeMode;
}

export const HUE_RANGE = { min: -180, max: 180, step: 1 } as const;
export const SATURATION_RANGE = { min: 0, max: 2, step: 0.01 } as const;
export const LIGHTNESS_RANGE = { min: 0.2, max: 2, step: 0.01 } as const;

// TweakCN's presets, with the same values; the first ten have a name, the combined ones show their values
export interface ThemePreset { id: string; hue: number; saturation: number; lightness: number }
export const THEME_PRESETS: ThemePreset[] = [
  { id: 'hue-120', hue: -120, saturation: 1, lightness: 1 },
  { id: 'hue-60', hue: -60, saturation: 1, lightness: 1 },
  { id: 'hue+60', hue: 60, saturation: 1, lightness: 1 },
  { id: 'hue+120', hue: 120, saturation: 1, lightness: 1 },
  { id: 'invert', hue: 180, saturation: 1, lightness: 1 },
  { id: 'grayscale', hue: 0, saturation: 0, lightness: 1 },
  { id: 'muted', hue: 0, saturation: 0.6, lightness: 1 },
  { id: 'vibrant', hue: 0, saturation: 1.4, lightness: 1 },
  { id: 'dimmer', hue: 0, saturation: 1, lightness: 0.8 },
  { id: 'brighter', hue: 0, saturation: 1, lightness: 1.2 },
  { id: 'H(+30) S(-50) L(-5%)', hue: 30, saturation: 0.5, lightness: 0.95 },
  { id: 'H(-20) S(+20) L(+5%)', hue: -20, saturation: 1.2, lightness: 1.05 },
  { id: 'H(+20) S(-30) L(-5%)', hue: 20, saturation: 0.7, lightness: 0.95 },
  { id: 'H(-10) S(-25) L(+10%)', hue: -10, saturation: 0.75, lightness: 1.1 },
  { id: 'H(+60) S(+50) L(+10%)', hue: 60, saturation: 1.5, lightness: 1.1 },
];
export const DEFAULT_THEME: ThemeSettings = { hue: 0, saturation: 1, lightness: 1, mode: 'light' };
export const THEME_STORAGE_KEY = 'sm-theme';

const clamp = (value: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, value));

// whatever was saved, a valid theme: bad or old values (the fixed themes' ids) fall back to the default
export function readThemeSettings(saved: string | null): ThemeSettings {
  if (!saved) return DEFAULT_THEME;
  try {
    const value = JSON.parse(saved) as Partial<Record<keyof ThemeSettings, unknown>>;
    const number = (field: unknown, fallback: number) => (typeof field === 'number' && Number.isFinite(field) ? field : fallback);
    return {
      hue: clamp(number(value.hue, 0), HUE_RANGE),
      saturation: clamp(number(value.saturation, 1), SATURATION_RANGE),
      lightness: clamp(number(value.lightness, 1), LIGHTNESS_RANGE),
      mode: value.mode === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return DEFAULT_THEME;
  }
}

type Token = keyof Palette;

function mapColours(value: string, change: (colour: Rgba) => Rgba) {
  return value.replace(COLOUR, (text) => {
    const colour = parseColour(text);
    return colour ? formatColour(change(colour)) : text;
  });
}

// one value turned by the sliders like TweakCN's adjustColorByHsl, every colour of a gradient or a shadow too
export function adjustColour(value: string, { hue, saturation, lightness }: Omit<ThemeSettings, 'mode'>) {
  return mapColours(value, (colour) => shiftColour(colour, hue, saturation, lightness));
}

// the palette of the mode turned by the sliders, the way TweakCN turns a theme: at the default it's the palette itself
export function buildTheme(settings: ThemeSettings): Palette {
  const base = settings.mode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
  if (settings.hue === 0 && settings.saturation === 1 && settings.lightness === 1) return { ...base };
  const theme: Palette = {};
  for (const [token, value] of Object.entries(base) as [Token, string][]) theme[token] = adjustColour(value, settings);
  return theme;
}

// the stickers and the achievements' art are drawings, so they're turned by a filter instead
export function artFilter({ hue, saturation, lightness }: ThemeSettings) {
  return `hue-rotate(${hue}deg) saturate(${saturation}) brightness(${Math.min(1.5, Math.max(0.5, lightness))})`;
}

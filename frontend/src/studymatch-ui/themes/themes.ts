import { COLOUR, contrast, formatColour, luminance, moveLightness, parseColour, shiftColour, type Rgba } from './colour';
import { DARK_PALETTE, LIGHT_PALETTE, type Palette } from './palette';

// The theme is StudyMatch's palette turned by three sliders, like TweakCN's HSL adjustments (#557)
export type ThemeMode = 'light' | 'dark';
export interface ThemeSettings {
  hue: number; // degrees the theme colours turn, -180 to 180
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

const NOTE_PAPERS = ['yellow', 'pink', 'blue', 'green', 'orange', 'violet']
  .flatMap((paper): Token[] => [`--sm-note-${paper}`, `--sm-note-${paper}-shade`]);

// Colours the main text sits on
const SURFACES: Token[] = [
  '--sm-canvas', '--sm-surface', '--sm-surface-2', '--sm-gray-25', '--sm-gray-50', '--sm-gray-100',
  '--sm-tint-lavender', '--sm-tint-sky', '--sm-tint-peach', '--sm-tint-mint', '--sm-tint-lemon', '--sm-tint-rose',
  '--sm-violet-50', '--sm-violet-100', '--sm-success-50', '--sm-warning-50', '--sm-danger-50', '--sm-danger-100',
];
const MAIN_SURFACES: Token[] = ['--sm-canvas', '--sm-surface', '--sm-surface-2'];

// White and black stay white and black: the white button and the black toast keep their meaning
const FIXED: Token[] = ['--sm-white', '--sm-black'];

// The glass colours are the canvas or a surface you can see through (sticky headers, sidebars, the tab bar), with
// whatever is under them. After the safety net each takes back the colour it's made of, just opaque enough for the
// text on it to keep 4.5:1 over anything, and never less than the palette's own (#570)
// Each with the texts that sit on it over content. The muted text is on the sidebar, which on a desktop only has the
// page behind it, but on a phone it slides over the page in the strong glass
export const GLASS: [Token, Token, Token[]][] = [
  ['--sm-glass-canvas', '--sm-canvas', ['--sm-text', '--sm-text-2']],
  ['--sm-glass', '--sm-surface', ['--sm-text', '--sm-text-2']],
  ['--sm-glass-strong', '--sm-surface', ['--sm-text', '--sm-text-2', '--sm-text-3']],
];

// the glass over a black (0) or white (255) backdrop: per channel, the darkest and lightest it can ever look
export function overBackdrop(glass: Rgba, backdrop: 0 | 255): Rgba {
  const mix = (channel: number) => channel * glass.a + backdrop * (1 - glass.a);
  return { r: mix(glass.r), g: mix(glass.g), b: mix(glass.b), a: 1 };
}

// both ends reach the ratio on the same side of the text, so nothing in between can come close to it
export function readableOverAnything(text: Rgba, glass: Rgba) {
  const ends = [overBackdrop(glass, 0), overBackdrop(glass, 255)];
  const sides = new Set(ends.map((end) => Math.sign(luminance(end) - luminance(text))));
  return ends.every((end) => contrast(text, end) >= TEXT_RATIO) && sides.size === 1;
}

// a step of 1% at a time from the palette's opacity; fully opaque is the solid colour, which the safety net checked
function glassOf(theme: Palette, solid: Token, onIt: Token[], opacity: number) {
  const colour = parseColour(theme[solid])!;
  const texts = onIt.map((text) => parseColour(theme[text])!);
  let a = opacity;
  while (a < 1 && !texts.every((text) => readableOverAnything(text, { ...colour, a }))) a = Math.min(1, (Math.round(a * 100) + 1) / 100);
  return formatColour({ ...colour, a });
}

// The safety net: each rule keeps a text colour readable on the colours it sits on.
// text: the text colour moves towards black or white, then the backgrounds if that isn't enough
// flip: the text colour switches between light and dark, then the backgrounds move away from it
// background: only the backgrounds move
interface Rule { text: Token; on: Token[]; adjust: 'text' | 'flip' | 'background'; ratio?: number }
export const READABILITY_RULES: Rule[] = [
  { text: '--sm-text', on: SURFACES, adjust: 'text' },
  { text: '--sm-text-2', on: MAIN_SURFACES, adjust: 'text' },
  { text: '--sm-text-3', on: MAIN_SURFACES, adjust: 'text' },
  { text: '--sm-violet-ink', on: [...MAIN_SURFACES, '--sm-violet-50', '--sm-violet-100'], adjust: 'text' },
  { text: '--sm-success-text', on: ['--sm-surface', '--sm-success-50'], adjust: 'text' },
  { text: '--sm-success-ink', on: ['--sm-surface', '--sm-success-50'], adjust: 'text' },
  { text: '--sm-danger-text', on: ['--sm-surface', '--sm-danger-50', '--sm-danger-100'], adjust: 'text' },
  { text: '--sm-danger-ink', on: ['--sm-surface', '--sm-danger-50'], adjust: 'text' },
  { text: '--sm-warning-ink', on: ['--sm-surface', '--sm-warning-50'], adjust: 'text' },
  { text: '--sm-info-ink', on: ['--sm-surface', '--sm-tint-sky'], adjust: 'text' },
  { text: '--sm-on-accent', on: ['--sm-violet', '--sm-violet-press'], adjust: 'flip' },
  { text: '--sm-on-accent', on: ['--sm-grad-brand'], adjust: 'background' },
  { text: '--sm-on-spark', on: ['--sm-spark'], adjust: 'flip' },
  { text: '--sm-on-danger', on: ['--sm-danger', '--sm-danger-press'], adjust: 'flip' },
  { text: '--sm-inverse-text', on: ['--sm-inverse', '--sm-inverse-hover'], adjust: 'flip' },
  { text: '--sm-white', on: ['--sm-ink'], adjust: 'background' },
  { text: '--sm-on-live', on: ['--sm-grad-live'], adjust: 'flip' },
  { text: '--sm-on-exec', on: ['--sm-exec'], adjust: 'flip' },
  { text: '--sm-gold-ink', on: ['--sm-gold'], adjust: 'text' },
  { text: '--sm-black', on: ['--sm-paper'], adjust: 'background' },
  ...[1, 2, 3, 4, 5, 6, 7].map((n): Rule => ({ text: `--sm-on-avatar-${n}`, on: [`--sm-avatar-${n}`], adjust: 'flip' })),
  { text: '--sm-note-ink', on: NOTE_PAPERS, adjust: 'text' },
  // icons, which need 3:1
  { text: '--sm-sky-ink', on: ['--sm-tint-sky'], adjust: 'text', ratio: 3 },
  { text: '--sm-peach-ink', on: ['--sm-tint-peach'], adjust: 'text', ratio: 3 },
  { text: '--sm-mint-ink', on: ['--sm-tint-mint'], adjust: 'text', ratio: 3 },
  { text: '--sm-lemon-ink', on: ['--sm-tint-lemon'], adjust: 'text', ratio: 3 },
  { text: '--sm-rose-ink', on: ['--sm-tint-rose'], adjust: 'text', ratio: 3 },
  { text: '--sm-toast-info', on: ['--sm-black'], adjust: 'text', ratio: 3 },
  { text: '--sm-toast-warning', on: ['--sm-black'], adjust: 'text', ratio: 3 },
  { text: '--sm-toast-danger', on: ['--sm-black'], adjust: 'text', ratio: 3 },
];
export const TEXT_RATIO = 4.5;

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };

function mapColours(value: string, change: (colour: Rgba) => Rgba, opaqueOnly = false) {
  return value.replace(COLOUR, (text) => {
    const colour = parseColour(text);
    if (!colour || (opaqueOnly && colour.a < 1)) return text;
    return formatColour(change(colour));
  });
}

// every colour written in a value: one for a colour, several for a gradient or a shadow
function coloursOf(value: string): Rgba[] {
  return (value.match(COLOUR) ?? []).map((text) => parseColour(text)).filter((colour): colour is Rgba => colour !== null);
}

// the lowest contrast a text colour has on any opaque colour of the backgrounds
export function worstContrast(text: Rgba, backgrounds: string[]) {
  const colours = backgrounds.flatMap(coloursOf).filter((colour) => colour.a === 1);
  return Math.min(...colours.map((colour) => contrast(text, colour)));
}

// a search checks each colour as it will be written, rounded to a hex code, so rounding can't drop it under
const rounded = (colour: Rgba) => parseColour(formatColour(colour))!;

function applyRule(theme: Palette, { text, on, adjust, ratio = TEXT_RATIO }: Rule) {
  const backgrounds = () => on.map((token) => theme[token]);
  const reaches = (colour: Rgba) => worstContrast(colour, backgrounds()) >= ratio;
  let ink = parseColour(theme[text])!;
  if (reaches(ink)) return;
  if (adjust === 'text') {
    const towards = worstContrast(BLACK, backgrounds()) >= worstContrast(WHITE, backgrounds()) ? 0 : 1;
    ink = rounded(moveLightness(ink, towards, (candidate) => reaches(rounded(candidate))));
  } else if (adjust === 'flip') {
    // light text switches to dark (or dark to light) when that reads as it is, otherwise it stays and the backgrounds move
    const opposite = luminance(ink) > 0.18 ? BLACK : WHITE;
    if (reaches(opposite)) ink = opposite;
  }
  if (!FIXED.includes(text)) theme[text] = formatColour(ink);
  if (reaches(ink)) return;
  // the text is as far as it goes, so the backgrounds move away from it
  const away = luminance(ink) > 0.18 ? 0 : 1;
  for (const token of on) {
    if (FIXED.includes(token)) continue;
    theme[token] = mapColours(theme[token], (colour) => rounded(moveLightness(colour, away, (candidate) => contrast(rounded(candidate), ink) >= ratio)), true);
  }
}

// one value turned by the sliders like TweakCN's adjustColorByHsl, every colour of a gradient or a shadow too
export function adjustColour(value: string, { hue, saturation, lightness }: Omit<ThemeSettings, 'mode'>) {
  return mapColours(value, (colour) => shiftColour(colour, hue, saturation, lightness));
}

const STATUS_TOKEN = /^--sm-(?:toast-)?(?:danger|success|warning)(?:-|$)/;

// the palette of the mode turned by the sliders the way TweakCN turns a theme, then the safety net:
// a text colour (or what it sits on) only moves where it would fall under 4.5:1
export function buildTheme(settings: ThemeSettings): Palette {
  const base = settings.mode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
  const unchanged = settings.hue === 0 && settings.saturation === 1 && settings.lightness === 1;
  const paperSettings = { ...settings, lightness: 1 };
  const theme: Palette = {};
  for (const [token, value] of Object.entries(base) as [Token, string][]) {
    if (unchanged) theme[token] = value;
    else if (STATUS_TOKEN.test(token)) {
      // Status colours keep their hue and stay tinted even in grayscale or at maximum brightness.
      theme[token] = mapColours(value, (colour) => shiftColour(colour, 0, Math.max(0.35, settings.saturation), settings.lightness, 0.97));
    } else theme[token] = adjustColour(value, NOTE_PAPERS.includes(token) ? paperSettings : settings);
  }
  READABILITY_RULES.forEach((rule) => applyRule(theme, rule));
  for (const [glass, solid, texts] of GLASS) theme[glass] = glassOf(theme, solid, texts, parseColour(base[glass])!.a);
  return theme;
}

// the achievements' art is a drawing, so a filter turns it instead. it follows the hue and saturation but not the
// lightness, which made it dark or washed out (#668). stickers aren't turned at all: one sent in a chat has to look
// the same for whoever reads it
export function artFilter({ hue, saturation }: ThemeSettings) {
  return `hue-rotate(${hue}deg) saturate(${saturation})`;
}

// the logo is the brand, the same in every theme (#668): its dots, and its box from the base palette so it only
// follows light or dark
export const LOGO_DOTS = ['#7a6bff', '#2a9fd6', '#eb6834', '#1baf7a'] as const;
export const logoBox = (mode: ThemeSettings['mode']) => (mode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE)['--sm-inverse'];

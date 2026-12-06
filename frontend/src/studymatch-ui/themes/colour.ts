// Colour maths for the theme editor (#557): reading the palette's colours, turning them by the sliders,
// and the WCAG contrast of the safety net that keeps text readable.

export interface Rgba { r: number; g: number; b: number; a: number }
export interface Hsl { h: number; s: number; l: number }

// a hex colour (#rgb, #rrggbb, #rrggbbaa) or an rgb()/rgba() with commas or spaces
export const COLOUR = /#[0-9a-f]{8}\b|#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|rgba?\([^)]*\)/gi;

export function parseColour(text: string): Rgba | null {
  const value = text.trim().toLowerCase();
  if (value.startsWith('#')) {
    const hex = value.length === 4 ? [...value.slice(1)].map((digit) => digit + digit).join('') : value.slice(1);
    if (!/^([0-9a-f]{6}|[0-9a-f]{8})$/.test(hex)) return null;
    const channel = (index: number) => Number.parseInt(hex.slice(index, index + 2), 16);
    return { r: channel(0), g: channel(2), b: channel(4), a: hex.length === 8 ? channel(6) / 255 : 1 };
  }
  const match = /^rgba?\(([^)]*)\)$/.exec(value);
  if (!match) return null;
  const parts = match[1].split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return null;
  const alpha = parts[3] === undefined ? 1 : parts[3].endsWith('%') ? Number.parseFloat(parts[3]) / 100 : Number.parseFloat(parts[3]);
  const [r, g, b] = parts.slice(0, 3).map(Number);
  return [r, g, b, alpha].some(Number.isNaN) ? null : { r, g, b, a: alpha };
}

export function formatColour({ r, g, b, a }: Rgba): string {
  const round = (value: number) => Math.round(Math.min(255, Math.max(0, value)));
  if (a < 1) return `rgba(${round(r)}, ${round(g)}, ${round(b)}, ${Math.round(a * 1000) / 1000})`;
  return `#${[r, g, b].map((value) => round(value).toString(16).padStart(2, '0')).join('')}`;
}

export function toHsl({ r, g, b }: Rgba): Hsl {
  const [red, green, blue] = [r / 255, g / 255, b / 255];
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === red ? (green - blue) / d + (green < blue ? 6 : 0) : max === green ? (blue - red) / d + 2 : (red - green) / d + 4;
  return { h: h * 60, s, l };
}

export function fromHsl({ h, s, l }: Hsl, a = 1): Rgba {
  const hue = ((h % 360) + 360) % 360 / 360;
  if (s === 0) return { r: l * 255, g: l * 255, b: l * 255, a };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number) => {
    const x = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return { r: channel(hue + 1 / 3) * 255, g: channel(hue) * 255, b: channel(hue - 1 / 3) * 255, a };
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

// TweakCN's adjustColorByHsl: the hue turns by the same angle, saturation and lightness are multiplied,
// and lightness never goes under 10%. A colour without a hue (white, black, a pure grey) is left as it is,
// like culori does when it has no hue to turn
export function shiftColour(colour: Rgba, hue: number, saturation: number, lightness: number, maxLightness = 1): Rgba {
  const { r, g, b } = colour;
  if (r === g && g === b) return colour;
  const hsl = toHsl(colour);
  return fromHsl({ h: hsl.h + hue, s: clamp01(hsl.s * saturation), l: Math.min(maxLightness, Math.max(0.1, hsl.l * lightness)) }, colour.a);
}

// WCAG 2 relative luminance and contrast ratio, for the safety net that keeps text readable
export function luminance({ r, g, b }: Rgba): number {
  const linear = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function contrast(first: Rgba, second: Rgba): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

// the same colour with a lightness picked by a search, the first that passes the test
// going from the current lightness towards `target` (0 is black, 1 is white)
export function moveLightness(colour: Rgba, target: 0 | 1, passes: (candidate: Rgba) => boolean): Rgba {
  if (passes(colour)) return colour;
  const hsl = toHsl(colour);
  const towards = (step: number) => fromHsl({ ...hsl, l: hsl.l + (target - hsl.l) * step }, colour.a);
  let [low, high] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (passes(towards(middle))) high = middle; else low = middle;
  }
  return towards(high);
}

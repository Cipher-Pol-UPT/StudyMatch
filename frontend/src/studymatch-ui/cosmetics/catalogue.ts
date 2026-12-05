import type { TFunction } from 'i18next';

export const STORE_FRAME_ART: Readonly<Record<string, string>> = {
  FRAME_NEON: '04-icy-blue.png',
  FRAME_LAUREL: '26-festive-wreath.png',
  FRAME_ORBIT: '08-violet.png',
  FRAME_RED_LIGHTNING: '01-red-lightning.png',
  FRAME_INK_BERRIES: '02-ink-and-berries.png',
  FRAME_PINK_BLOSSOMS: '03-pink-blossoms.png',
  FRAME_ROSE_PINK: '05-rose-pink.png',
  FRAME_AMBER_ORANGE: '06-amber-orange.png',
  FRAME_MINT_GREEN: '07-mint-green.png',
  FRAME_WESTERN: '09-western.png',
  FRAME_CAT_BLACK: '10-cat-ears-black.png',
  FRAME_CAT_WHITE: '11-cat-ears-white.png',
  FRAME_CAT_GOLD: '12-cat-ears-gold.png',
  FRAME_ENERGY_RED: '14-energy-red.png',
  FRAME_ENERGY_GREEN: '15-energy-green.png',
  FRAME_ENERGY_BLUE: '16-energy-blue.png',
  FRAME_ENERGY_TEAL: '17-energy-teal.png',
  FRAME_ENERGY_PINK: '18-energy-pink.png',
  FRAME_ENERGY_ORANGE: '19-energy-orange.png',
  FRAME_DUEL: '22-duel.png',
  FRAME_INK_TITLE: '23-ink-title.png',
  FRAME_INK_PORTRAITS: '24-ink-portraits.png',
  FRAME_RAVEN: '27-raven-and-thorns.png',
  FRAME_CAMPER: '28-yellow-camper.png',
  FRAME_METALLIC: '29-metallic-emblem.png',
  FRAME_INK_WARRIOR: '30-ink-warrior.png',
};

export const PICTURE_EFFECTS = new Set(['EFFECT_GLOW', 'EFFECT_SPARKLES', 'EFFECT_PARTICLES']);
export const NAME_GRADIENTS = new Set(['GRADIENT_SUNSET', 'GRADIENT_OCEAN', 'GRADIENT_AURORA']);
export const PASS_SKINS = new Set([
  'PASS_MIDNIGHT', 'PASS_HOLOGRAM', 'PASS_CAMPUS',
  'PASS_FIELD_NOTES', 'PASS_OBSERVATORY', 'PASS_PRISM',
]);
export const OPENING_EFFECTS = new Set(['OPENING_CONFETTI', 'OPENING_CURTAIN', 'OPENING_STARFALL']);

export function frameUrl(code?: string) {
  if (!code || !Object.hasOwn(STORE_FRAME_ART, code)) return undefined;
  return `${import.meta.env.BASE_URL}profile-frames/${STORE_FRAME_ART[code]}`;
}

// New server items can be shown before this client has their label.
export function itemName(code: string, t: TFunction) {
  const fallback = code.replace(/^(FRAME|EFFECT|GRADIENT|PASS|TITLE|OPENING|STICKER)_/, '')
    .toLowerCase().replace(/(^|[_-])([a-z0-9])/g, (_, separator: string, letter: string) =>
      (separator ? ' ' : '') + letter.toUpperCase());
  return t(`store.items.${code}`, { defaultValue: fallback });
}

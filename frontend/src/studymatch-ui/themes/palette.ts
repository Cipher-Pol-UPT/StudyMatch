// StudyMatch's colours (#557). The theme editor turns these by the sliders and writes them on :root,
// so every colour in the app comes from here; tokens.css only keeps the shape, space, type and motion.

export type Palette = Record<`--sm-${string}`, string>;

export const LIGHT_PALETTE: Palette = {
  // Brand
  '--sm-violet': '#4a3df5', // StudyMatch Violet, the hero colour
  '--sm-violet-press': '#3b2fe0',
  '--sm-violet-ink': '#2c22b8', // violet text on light tints
  '--sm-violet-50': '#f0eeff',
  '--sm-violet-100': '#e1ddff',
  '--sm-violet-a12': 'rgba(74, 61, 245, 0.12)',
  '--sm-violet-a18': 'rgba(74, 61, 245, 0.18)',
  '--sm-spark': '#d9ff3f', // high-impact accent, never a full background
  '--sm-black': '#000000',
  '--sm-white': '#ffffff',
  '--sm-ink': '#0d0b24', // deep violet-black for dark surfaces

  // Neutrals (warm)
  '--sm-gray-25': '#fafaf9',
  '--sm-gray-50': '#f4f4f2',
  '--sm-gray-100': '#ebebe8',
  '--sm-gray-200': '#dcdcd8',
  '--sm-gray-300': '#c4c4bf',
  '--sm-gray-400': '#9a9a95',
  '--sm-gray-500': '#76766f',
  '--sm-gray-600': '#5a5a55',
  '--sm-gray-800': '#262624',
  '--sm-gray-900': '#111111',

  // Semantic
  '--sm-text': '#000000',
  '--sm-text-2': '#5a5a55',
  '--sm-text-3': '#70706b',
  '--sm-surface': '#ffffff',
  '--sm-surface-2': '#f4f4f2',
  '--sm-border': '#e6e6e3',
  '--sm-success': '#00a650',
  '--sm-success-ink': '#007a3b',
  '--sm-success-50': '#e3f7ec',
  '--sm-warning': '#f2a100',
  '--sm-warning-ink': '#8a5a00',
  '--sm-warning-50': '#fff4dc',
  '--sm-danger': '#e5322d',
  '--sm-danger-press': '#cc2622',
  '--sm-danger-ink': '#b5221e',
  '--sm-danger-50': '#fdeceb',
  '--sm-danger-100': '#fbdcda',
  '--sm-on-accent': '#ffffff',
  '--sm-on-spark': '#000000',
  '--sm-on-danger': '#ffffff',
  '--sm-inverse': '#000000',
  '--sm-inverse-text': '#ffffff',
  '--sm-inverse-hover': '#262624',
  '--sm-info-ink': '#11618a',
  '--sm-success-text': '#006b34',
  '--sm-danger-text': '#a31d19',

  // Tints: soft, colourful canvases (iOS / Stripe inspired), with the icon colour on each
  '--sm-tint-lavender': '#efecff',
  '--sm-tint-sky': '#e4f3ff',
  '--sm-tint-peach': '#ffeee4',
  '--sm-tint-mint': '#e1f8ee',
  '--sm-tint-lemon': '#f7fbd8',
  '--sm-tint-rose': '#ffe9f2',
  '--sm-sky-ink': '#1f86c0',
  '--sm-peach-ink': '#d4561f',
  '--sm-mint-ink': '#13915f',
  '--sm-lemon-ink': '#6b7a00',
  '--sm-rose-ink': '#c63d7c',
  '--sm-glow-lavender': '#d6ceff',
  '--sm-glow-sky': '#bfe3ff',
  '--sm-glow-peach': '#ffd2bb',
  '--sm-glow-mint': '#b8edd5',
  '--sm-canvas': '#f6f6fb', // page background, a hint of violet

  // Translucent fills: work on any coloured surface (iOS system fills)
  '--sm-fill': 'rgba(60, 60, 90, 0.08)',
  '--sm-fill-hover': 'rgba(60, 60, 90, 0.13)',
  '--sm-fill-strong': 'rgba(60, 60, 90, 0.18)',
  '--sm-hairline': 'rgba(60, 60, 90, 0.08)',
  '--sm-glass': 'rgba(255, 255, 255, 0.78)',
  '--sm-glass-canvas': 'rgba(246, 246, 251, 0.75)',
  '--sm-glass-strong': 'rgba(255, 255, 255, 0.96)',
  '--sm-white-hover': '#f4f4f2',
  '--sm-mesh-1': '#7a6bff',
  '--sm-mesh-2': '#2a9fd6',
  '--sm-mesh-3': '#eb6834',

  // Gradients
  '--sm-grad-brand': 'linear-gradient(135deg, #7a6bff 0%, #4a3df5 45%, #2a9fd6 100%)',
  '--sm-grad-sunrise': 'linear-gradient(135deg, #ff8a65 0%, #ff5f9e 50%, #7a6bff 100%)',
  '--sm-grad-fresh': 'linear-gradient(135deg, #d9ff3f 0%, #4fe3a5 50%, #2a9fd6 100%)',
  '--sm-grad-live': 'linear-gradient(135deg, #1baf7a, #0f8a8f 60%, #2a7fd6)', // a study room that's on now
  '--sm-on-live': '#ffffff',

  // Elevation: soft, Stripe-like
  '--sm-shadow-sm': '0 1px 2px rgba(20, 20, 60, 0.06), 0 2px 6px -2px rgba(20, 20, 60, 0.06)',
  '--sm-shadow-md': '0 2px 4px rgba(20, 20, 60, 0.04), 0 12px 32px -12px rgba(30, 25, 90, 0.18)',
  '--sm-shadow-lg': '0 4px 8px rgba(20, 20, 60, 0.04), 0 30px 60px -24px rgba(30, 25, 90, 0.28)',
  '--sm-shadow-violet': '0 10px 28px -10px rgba(74, 61, 245, 0.55)',
  '--sm-shadow-live': '0 14px 32px -14px rgba(16, 140, 120, 0.7)',

  // Big Five traits (data palette, CVD-validated): extraversion, agreeableness, openness, conscientiousness, neuroticism
  '--sm-lead': '#5b4fe0',
  '--sm-tech': '#2a9fd6',
  '--sm-creative': '#eb6834',
  '--sm-exec': '#1baf7a',
  '--sm-neuro': '#6b7a99',
  '--sm-on-exec': '#06291c', // what sits on --sm-exec, white only gets 2.8:1 there

  // Achievement rarity
  '--sm-rarity-common': '#8f8fa3',
  '--sm-rarity-rare': '#2a9fd6',
  '--sm-rarity-epic': '#8b5cf6',
  '--sm-rarity-legendary': '#f2a100',

  // Gold for tutors and stars, the paper of a certificate
  '--sm-gold': '#ffc93c',
  '--sm-gold-ink': '#6b4600',
  '--sm-star': '#ffb21e',
  '--sm-paper': '#fffdf8',

  // Pictures without a photo, one gradient per person
  '--sm-avatar-1': 'linear-gradient(135deg, #8f82ff, #4a3df5)',
  '--sm-avatar-2': 'linear-gradient(135deg, #6cc6f5, #2a7fd6)',
  '--sm-avatar-3': 'linear-gradient(135deg, #ffad7a, #eb6834)',
  '--sm-avatar-4': 'linear-gradient(135deg, #5fe0ad, #139e6c)',
  '--sm-avatar-5': 'linear-gradient(135deg, #ff8fbf, #d4498b)',
  '--sm-avatar-6': 'linear-gradient(135deg, #b5a6ff, #7a4cf0)',
  '--sm-avatar-7': 'linear-gradient(135deg, #4b4b5a, #111118)',
  '--sm-on-avatar-1': '#ffffff', // the initials on each, light or dark, whichever reads
  '--sm-on-avatar-2': '#ffffff',
  '--sm-on-avatar-3': '#ffffff',
  '--sm-on-avatar-4': '#ffffff',
  '--sm-on-avatar-5': '#ffffff',
  '--sm-on-avatar-6': '#ffffff',
  '--sm-on-avatar-7': '#ffffff',

  // A colour per subject, the backend has none
  '--sm-subject-1': '#ef535b',
  '--sm-subject-2': '#6fba7b',
  '--sm-subject-3': '#51bfd7',
  '--sm-subject-4': '#df8fdf',
  '--sm-subject-5': '#9b6bd1',
  '--sm-subject-6': '#f2a65a',
  '--sm-subject-7': '#5c7cfa',
  '--sm-subject-8': '#38b2ac',

  // Sticky notes: paper stays paper in dark mode too
  '--sm-note-yellow': '#ffe66d',
  '--sm-note-yellow-shade': '#f3d447',
  '--sm-note-pink': '#ffb8d2',
  '--sm-note-pink-shade': '#f79fc0',
  '--sm-note-blue': '#ade0ff',
  '--sm-note-blue-shade': '#8fcff7',
  '--sm-note-green': '#bff2c6',
  '--sm-note-green-shade': '#a0e4aa',
  '--sm-note-orange': '#ffca94',
  '--sm-note-orange-shade': '#f8b374',
  '--sm-note-violet': '#d9d0ff',
  '--sm-note-violet-shade': '#c4b7fb',
  '--sm-note-ink': '#1f2547',

  // The icons of a toast, on its black
  '--sm-toast-info': '#a9a1ff',
  '--sm-toast-warning': '#ffc94d',
  '--sm-toast-danger': '#ff7b76',
};

// StudyMatch at night: violet-black surfaces, the same violet a little lighter, light text
export const DARK_PALETTE: Palette = {
  ...LIGHT_PALETTE,
  '--sm-violet': '#6556f5',
  '--sm-violet-press': '#5546e6',
  '--sm-violet-ink': '#b9b1ff',
  '--sm-violet-50': '#1f1c45',
  '--sm-violet-100': '#2b2763',
  '--sm-violet-a12': 'rgba(122, 107, 255, 0.16)',
  '--sm-violet-a18': 'rgba(122, 107, 255, 0.24)',
  '--sm-ink': '#07061a',

  '--sm-gray-25': '#16152b',
  '--sm-gray-50': '#1d1c36',
  '--sm-gray-100': '#25233f',
  '--sm-gray-200': '#33314f',
  '--sm-gray-300': '#4a4768',
  '--sm-gray-400': '#77748f',
  '--sm-gray-500': '#918ea8',
  '--sm-gray-600': '#aeabc4',
  '--sm-gray-800': '#eeedf8',
  '--sm-gray-900': '#eeedf8',

  '--sm-text': '#eeedf8',
  '--sm-text-2': '#aeabc4',
  '--sm-text-3': '#918ea8',
  '--sm-surface': '#16152b',
  '--sm-surface-2': '#1d1c36',
  '--sm-border': '#2c2a48',
  '--sm-success': '#3fbf7f',
  '--sm-success-ink': '#7fe0ae',
  '--sm-success-50': '#10291c',
  '--sm-warning': '#f2b33d',
  '--sm-warning-ink': '#f6cd7c',
  '--sm-warning-50': '#33240b',
  '--sm-danger': '#d63a33',
  '--sm-danger-press': '#bf2f29',
  '--sm-danger-ink': '#ff9a90',
  '--sm-danger-50': '#3a1214',
  '--sm-danger-100': '#4d181b',
  '--sm-inverse': '#eeedf8',
  '--sm-inverse-text': '#0d0c1a',
  '--sm-inverse-hover': '#ffffff',
  '--sm-info-ink': '#8ccdf2',
  '--sm-success-text': '#7fe0ae',
  '--sm-danger-text': '#ff9a90',

  '--sm-tint-lavender': '#221f45',
  '--sm-tint-sky': '#132538',
  '--sm-tint-peach': '#33201a',
  '--sm-tint-mint': '#11291f',
  '--sm-tint-lemon': '#26260f',
  '--sm-tint-rose': '#33162a',
  '--sm-sky-ink': '#6cc6f5',
  '--sm-peach-ink': '#ff9a6b',
  '--sm-mint-ink': '#4fd79f',
  '--sm-lemon-ink': '#cfe05a',
  '--sm-rose-ink': '#f37fb3',
  '--sm-glow-lavender': '#3a3380',
  '--sm-glow-sky': '#1d4466',
  '--sm-glow-peach': '#5c3322',
  '--sm-glow-mint': '#1d4d39',
  '--sm-canvas': '#0d0c1a',

  '--sm-fill': 'rgba(220, 215, 255, 0.07)',
  '--sm-fill-hover': 'rgba(220, 215, 255, 0.11)',
  '--sm-fill-strong': 'rgba(220, 215, 255, 0.16)',
  '--sm-hairline': 'rgba(220, 215, 255, 0.08)',
  '--sm-glass': 'rgba(22, 21, 43, 0.8)',
  '--sm-glass-canvas': 'rgba(13, 12, 26, 0.8)',
  '--sm-glass-strong': 'rgba(22, 21, 43, 0.92)',
  '--sm-white-hover': '#e4e2f2',

  '--sm-grad-brand': 'linear-gradient(135deg, #7a6bff 0%, #5546e6 45%, #1f74a6 100%)',
  '--sm-grad-sunrise': 'linear-gradient(135deg, #ff8a65 0%, #e04d8a 50%, #6556f5 100%)',
  '--sm-grad-fresh': 'linear-gradient(135deg, #b8e02a 0%, #2fbf85 50%, #1f74a6 100%)',

  '--sm-shadow-sm': '0 1px 2px rgba(0, 0, 0, 0.4), 0 2px 6px -2px rgba(0, 0, 0, 0.4)',
  '--sm-shadow-md': '0 2px 4px rgba(0, 0, 0, 0.3), 0 12px 32px -12px rgba(0, 0, 0, 0.6)',
  '--sm-shadow-lg': '0 4px 8px rgba(0, 0, 0, 0.3), 0 30px 60px -24px rgba(0, 0, 0, 0.75)',
  '--sm-shadow-violet': '0 10px 28px -10px rgba(101, 86, 245, 0.6)',

  '--sm-paper': '#fffdf8',
};

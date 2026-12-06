// AuthStatus' icon box: background and icon colour, only pairs the themes keep readable (READABILITY_RULES), so the
// icon never fades into its box in any theme (#651)
export const STATUS_TONES = {
  violet: ['--sm-violet-50', '--sm-violet-ink'],
  danger: ['--sm-danger-50', '--sm-danger-ink'],
} as const;

export type StatusTone = keyof typeof STATUS_TONES;

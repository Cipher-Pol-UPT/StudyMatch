import './avatar.css';

// the palette's avatar gradients, each with the initials colour that reads on it (#557)
const AVATARS = [1, 2, 3, 4, 5, 6, 7];
export const AVATAR_GRADIENTS = AVATARS.map((n) => `var(--sm-avatar-${n})`);
export const AVATAR_INKS = AVATARS.map((n) => `var(--sm-on-avatar-${n})`);

export function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

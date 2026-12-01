import { hashString } from '../../utils/shared';
import '../button/button.css';
import './sticky-note.css';
import type { NoteColor } from './StickyNote';

export const NOTE_COLORS: NoteColor[] = ['yellow', 'pink', 'blue', 'green', 'orange', 'violet'];

// the paper colours, from the palette so the theme turns them (#557)
export const NOTE_HEX: Record<NoteColor, string> = {
  yellow: 'var(--sm-note-yellow)',
  pink: 'var(--sm-note-pink)',
  blue: 'var(--sm-note-blue)',
  green: 'var(--sm-note-green)',
  orange: 'var(--sm-note-orange)',
  violet: 'var(--sm-note-violet)',
};

export function tiltFor(id: string) {
  return ((hashString(id) % 70) - 35) / 10; 
}

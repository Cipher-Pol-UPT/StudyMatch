import { HomeCard } from '../../types/enums';
import type { HomeCardData } from '../../types/homeLayout';

// every card in the enum's order and showing, the home of a student who never changed it
export const DEFAULT_LAYOUT: HomeCardData[] = HomeCard.map(card => ({ card, visible: true }));

// the small cards sit side by side, so the ones next to each other share a row
const SMALL_CARDS: ReadonlySet<HomeCard> = new Set<HomeCard>(['GETTING_STARTED', 'NEXT_ACHIEVEMENT', 'TUTORING']);

export type HomeRow = { kind: 'small'; cards: HomeCard[] } | { kind: 'wide'; card: HomeCard };

// a card this frontend doesn't know is left out, and one the reply doesn't have goes at the end and shows,
// the same as the backend does with the ones a save leaves out
export function withEveryCard(cards: readonly HomeCardData[]): HomeCardData[] {
  const known = cards.filter((entry, index) => HomeCard.includes(entry.card)
    && cards.findIndex(other => other.card === entry.card) === index);
  const missing = DEFAULT_LAYOUT.filter(entry => !known.some(other => other.card === entry.card));
  return [...known, ...missing];
}

export function moveCard(cards: readonly HomeCardData[], index: number, step: -1 | 1): HomeCardData[] {
  const target = index + step;
  if (target < 0 || target >= cards.length) {
    return [...cards];
  }
  const moved = [...cards];
  [moved[index], moved[target]] = [moved[target], moved[index]];
  return moved;
}

export function sameLayout(a: readonly HomeCardData[], b: readonly HomeCardData[]): boolean {
  return a.length === b.length && a.every((entry, index) => entry.card === b[index].card && entry.visible === b[index].visible);
}

export function homeRows(cards: readonly HomeCard[]): HomeRow[] {
  const rows: HomeRow[] = [];
  for (const card of cards) {
    const last = rows.at(-1);
    if (!SMALL_CARDS.has(card)) {
      rows.push({ kind: 'wide', card });
    } else if (last?.kind === 'small') {
      last.cards.push(card);
    } else {
      rows.push({ kind: 'small', cards: [card] });
    }
  }
  return rows;
}

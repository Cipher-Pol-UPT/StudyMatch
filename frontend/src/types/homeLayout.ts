import type { HomeCard } from './enums';

// one card of the student home and whether it shows (#544)
export interface HomeCardData {
  card: HomeCard;
  visible: boolean;
}

export interface HomeLayoutData {
  cards: HomeCardData[];
}

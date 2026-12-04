import type { Sticker, StoreItemKind } from './enums';

export interface StoreItem {
  id: number;
  code: string;
  kind: StoreItemKind;
  stickers: Sticker[];
}

export interface StoreOffer extends StoreItem {
  price: number;
  owned: boolean;
}

export interface OwnedItem extends StoreItem {
  worn: boolean;
  boughtAt: string;
}

export interface DailyStore {
  items: StoreOffer[];
  changesAt: string;
}

export interface StorePurchase {
  item: OwnedItem;
  balance: number;
}

export type WornItems = Partial<Record<StoreItemKind, string>>;

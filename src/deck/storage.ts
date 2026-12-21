// Decks saved in the browser's local storage, under one key, as JSON. A
// stored value Sandpiece cannot read is left in place and reads as no decks,
// so a later version can still recover it.
import type { Deck } from './deck.ts';

export const STORAGE_KEY = 'sandpiece.decks.v1';

export interface DeckStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isDeck(value: unknown): value is Deck {
  if (!value || typeof value !== 'object') return false;
  const d = value as Record<string, unknown>;
  return (
    typeof d.id === 'string' &&
    typeof d.name === 'string' &&
    (d.leader === null || typeof d.leader === 'string') &&
    (d.regulation === undefined || d.regulation === 'standard' || d.regulation === 'extra') &&
    Array.isArray(d.main) &&
    d.main.every((e) => e && typeof e.cardId === 'string' && Number.isInteger(e.count) && e.count > 0)
  );
}

export function loadDecks(store: DeckStore): Deck[] {
  try {
    const parsed: unknown = JSON.parse(store.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isDeck) : [];
  } catch {
    return [];
  }
}

export function saveDecks(store: DeckStore, decks: readonly Deck[]): void {
  store.setItem(STORAGE_KEY, JSON.stringify(decks));
}

// A deck as the deck builder keeps it: one Leader and the main deck's cards
// by card number with their copies. Alternate arts share their card's number,
// so a deck names base numbers only and the four-copy limit counts them as one.
import type { RegulationId } from '../catalog/regulation.ts';

export interface DeckEntry {
  cardId: string;
  count: number;
}

export interface Deck {
  id: string;
  name: string;
  leader: string | null;
  main: DeckEntry[];
  /** The tournament regulation the deck is built for; Standard when absent. */
  regulation?: RegulationId;
}

export const MAIN_DECK_SIZE = 50;
export const MAX_COPIES = 4;

export function mainCount(deck: Pick<Deck, 'main'>): number {
  return deck.main.reduce((sum, e) => sum + e.count, 0);
}

export function copiesOf(deck: Pick<Deck, 'main'>, cardId: string): number {
  return deck.main.find((e) => e.cardId === cardId)?.count ?? 0;
}

/** The deck with `delta` more (or fewer) copies of a card; entries at zero are dropped. */
export function addCard(deck: Deck, cardId: string, delta: number): Deck {
  const have = copiesOf(deck, cardId);
  const count = Math.max(0, have + delta);
  const main = have
    ? deck.main.map((e) => (e.cardId === cardId ? { ...e, count } : e)).filter((e) => e.count > 0)
    : count > 0
      ? [...deck.main, { cardId, count }]
      : deck.main;
  return { ...deck, main };
}

export function newDeckId(): string {
  return `deck-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

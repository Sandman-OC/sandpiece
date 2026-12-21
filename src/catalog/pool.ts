import { allCards } from '@tcg/op-cards';
import type { OPCard } from '@tcg/op-types';
import { engineCardsWithReprints, newCards } from '../sets/index.ts';

export type CardType = OPCard['cardType'];

/** How many cards of each type a list holds. */
export function countByType(cards: readonly Pick<OPCard, 'cardType'>[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const card of cards) counts[card.cardType] = (counts[card.cardType] ?? 0) + 1;
  return counts;
}

/** The cards the pinned engine holds. */
export const engineCards: readonly OPCard[] = allCards;

/** Every card: the pinned engine's, then those released after it (src/sets). */
export const cards: readonly OPCard[] = [...engineCardsWithReprints, ...newCards];

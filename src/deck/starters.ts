// The starter decks as decks, named after their products.
import type { CardIndex } from './card-index.ts';
import type { Deck } from './deck.ts';
import { STARTER_LISTS } from './starters/index.ts';
import { parseDeckList } from './text-list.ts';
import { setById } from '../catalog/sets.ts';

export function starterDecks(index: CardIndex): Deck[] {
  return STARTER_LISTS.map(({ setId, list }) => {
    const { leader, main } = parseDeckList(list, index);
    const set = setById(setId);
    return { id: `starter-${setId.toLowerCase()}`, name: set ? `${set.code} ${starterTitle(set.name)}` : setId, leader, main };
  });
}

/** "STARTER DECK -Straw Hat Crew- [ST-01]" reads as "Straw Hat Crew", "STARTER DECK EX -GEAR5- [ST-21]" as "EX GEAR5". */
export function starterTitle(productName: string): string {
  const title = productName
    .replace(/\s*\[[^\]]+\]\s*$/, '')
    .replace(/^(STARTER|ULTRA) DECK\s*/, '')
    .replace(/-([^-]+)-/, '$1')
    .trim();
  return title || productName;
}

// The cards released after the pinned engine commit, and later reprints of
// cards it holds, registered with the engine on import so getCard, deck
// checks and matches know them. Anything that starts a match imports this
// before the first card is looked up.
import { allCards } from '@tcg/op-cards';
import { registerCards } from '@tcg/op-cards-runtime';
import type { OPCard } from '@tcg/op-types';
import { definitions } from './cards/index.ts';
import { toEngineCard, withReprints } from './define.ts';
import { reprints } from './reprints.ts';

export const newCards: readonly OPCard[] = definitions.map(toEngineCard);

/** The engine's cards, each reprinted one with its later printings added. */
export const engineCardsWithReprints: readonly OPCard[] = allCards.map((card) => withReprints(card, reprints));

registerCards([...engineCardsWithReprints.filter((card, i) => card !== allCards[i]), ...newCards]);

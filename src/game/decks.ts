// The decks a game can be played with: TCG Engines' six ready-made decks, one
// per colour, a deck built from the card pool for any standard Leader, or a
// list from the deck builder.
import { TEST_DECKS } from '@tcg/op-engine';
import { getCard } from '@tcg/op-cards';
import type { DeckList } from '../engine/adapter.ts';
import { buildDeck } from '../engine/decks.ts';
import type { DeckChoice } from './protocol.ts';

export interface ReadyDeck {
  id: string;
  name: string;
  leaderId: string;
}

function title(id: string): string {
  const words = id.split('-').join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const READY_DECKS: readonly ReadyDeck[] = Object.entries(TEST_DECKS).map(([id, deck]) => ({
  id,
  name: `${title(id)}: ${getCard(deck.leaderId).i18n.en.name}`,
  leaderId: deck.leaderId,
}));

/** The deck list a choice stands for; a built deck is the same for the same seed. */
export function deckFor(choice: DeckChoice, seed: string): DeckList {
  if (choice.kind === 'list') return { leader: choice.leader, main: [...choice.main] };
  if (choice.kind === 'ready') {
    const deck = TEST_DECKS[choice.id as keyof typeof TEST_DECKS];
    if (!deck) throw new Error(`No ready-made deck called ${choice.id}.`);
    return { leader: deck.leaderId, main: [...deck.mainDeck] };
  }
  return buildDeck(choice.leaderId, seed);
}

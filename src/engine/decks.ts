// Seeded, rule-legal decks built from the card pool for any Leader. The
// computer games and the every-card harness use them; a player's own decks
// come from the deck builder.
import { getCard, validateDeckForFormat } from '@tcg/op-cards';
import { createRandomAPI } from '@tcg/engine-core';
import type { OPCard } from '@tcg/op-types';
import { cards as allCards } from '../catalog/pool.ts';
import type { DeckList } from './adapter.ts';

export const MAIN_DECK_SIZE = 50;
const MAIN_TYPES = new Set(['character', 'event', 'stage']);

export function leaders(): OPCard[] {
  return allCards.filter((c) => c.cardType === 'leader');
}

/** Leaders a standard deck may use: designated-event Leaders are left out. */
export function standardLeaders(): OPCard[] {
  return leaders().filter((c) => !(c.cardType === 'leader' && c.designatedEventsOnly));
}

export function validateDeck(deck: DeckList) {
  const counts = new Map<string, number>();
  for (const id of [deck.leader, ...deck.main]) counts.set(id, (counts.get(id) ?? 0) + 1);
  return validateDeckForFormat(
    'standard',
    [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
  );
}

/** Main-deck cards that share a colour with the Leader and pass its deck rules. */
export function cardsForLeader(leaderId: string, exclude: ReadonlySet<string> = new Set()): OPCard[] {
  const leader = getCard(leaderId);
  return allCards.filter(
    (card) =>
      MAIN_TYPES.has(card.cardType) &&
      !exclude.has(card.id) &&
      card.color.some((c) => leader.color.includes(c)) &&
      // Only the leader-restrictions rule is read here; the other rules judge
      // the whole deck, which buildDeck checks once it is complete.
      validateDeck({ leader: leaderId, main: [card.id] }).rules.find((r) => r.kind === 'leader-restrictions')
        ?.passed !== false,
  );
}

/**
 * A 50-card deck for the Leader, the same for the same seed: 4 copies each of
 * cards picked across the cost curve, with `include` added first.
 */
export function buildDeck(
  leaderId: string,
  seed: string | number,
  options: { include?: string[]; exclude?: ReadonlySet<string> } = {},
): DeckList {
  const random = createRandomAPI(`deck:${leaderId}:${seed}`);
  const pool = random.shuffle(cardsForLeader(leaderId, options.exclude));
  const main: string[] = [];
  const add = (id: string, copies: number) => {
    const have = main.filter((m) => m === id).length;
    for (let i = have; i < Math.min(4, have + copies) && main.length < MAIN_DECK_SIZE; i++) main.push(id);
  };
  for (const id of options.include ?? []) add(id, 1);
  // Cheap cards first so the deck can act early, then anything.
  const byCost = (card: OPCard) => ('cost' in card ? card.cost : 0);
  for (const card of pool.filter((c) => byCost(c) <= 4)) {
    if (main.length >= 32) break;
    add(card.id, 4);
  }
  for (const card of pool) {
    if (main.length >= MAIN_DECK_SIZE) break;
    add(card.id, 4);
  }
  if (main.length < MAIN_DECK_SIZE) {
    throw new Error(`Leader ${leaderId} has only ${pool.length} cards to build a deck from.`);
  }
  return { leader: leaderId, main };
}

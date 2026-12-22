// The computer's deck for a game against one Leader's tournament lists: one
// of that Leader's saved lists (or of one of its deck types), picked from
// the game's seed, so the same seed deals the same list. With flex variants,
// 2 to 4 of the list's flex cards - cards fewer than FLEX_SHARE of the
// Leader's lists run - are each swapped, all copies, for a card other lists
// run, so a matchup is not the same 50 cards every game.
import { createRandomAPI } from '@tcg/engine-core';
import { getCard, hasCard } from '@tcg/op-cards';
import { buildCatalog } from '../catalog/catalog.ts';
import { cards as pool } from '../catalog/pool.ts';
import { checkDeck, indexCards, type CardIndex, type Deck } from '../deck/index.ts';
import type { DeckList } from '../engine/adapter.ts';
import { deckTypes } from './deck-types.ts';
import { fieldLists, fieldMeta } from './index.ts';
import type { FieldList } from './types.ts';

/** A card fewer than this share of the reference lists run is a flex card. */
export const FLEX_SHARE = 0.9;
/** How many flex cards a variant swaps, at least and at most. */
export const MIN_SWAPS = 2;
export const MAX_SWAPS = 4;

export type Variants = 'real' | 'flex';

export interface FieldChoice {
  leaderId: string;
  /** One of the Leader's deck types, by its place in deckTypes(); every list when absent. */
  type?: number;
  variants: Variants;
}

/** One swap a variant made: every copy of `out` for as many of `in`. */
export interface Swap {
  out: string;
  in: string;
  copies: number;
}

/** Which list the computer was dealt, for the game-over dialog and the replay. */
export interface DealtList {
  leader: string;
  event: { name: string; date: string; players: number };
  placing: number | null;
  /** Empty for a real list. */
  swaps: Swap[];
}

export interface FieldLeader {
  leader: string;
  lists: number;
}

/**
 * Leaders with saved lists, the most lists first; the players who chose a
 * Leader at the events, lists published or not, break a tie.
 */
export function fieldLeaders(lists: readonly FieldList[] = fieldLists): FieldLeader[] {
  const counts = new Map<string, number>();
  for (const l of lists) counts.set(l.leader, (counts.get(l.leader) ?? 0) + 1);
  const players = new Map(fieldMeta.leaders.map((l) => [l.leader, l.players]));
  return [...counts]
    .map(([leader, n]) => ({ leader, lists: n }))
    .sort((a, b) => b.lists - a.lists || (players.get(b.leader) ?? 0) - (players.get(a.leader) ?? 0) || (a.leader < b.leader ? -1 : 1));
}

/** The lists a choice deals from: the Leader's, or its chosen type's. A type no longer there falls back to every list. */
export function choiceLists(choice: FieldChoice, lists: readonly FieldList[] = fieldLists): readonly FieldList[] {
  const own = lists.filter((l) => l.leader === choice.leaderId);
  if (choice.type === undefined) return own;
  return deckTypes(own)[choice.type]?.lists ?? own;
}

/**
 * The lists flex cards and their replacements are judged against: the
 * Leader's own, or, for a Leader with one list, that list and the lists of
 * Leaders of the same colours, since one list alone has no flex cards.
 */
export function referenceLists(leaderId: string, lists: readonly FieldList[] = fieldLists): FieldList[] {
  const own = lists.filter((l) => l.leader === leaderId);
  if (own.length !== 1) return own;
  const colours = (id: string) => (hasCard(id) ? [...getCard(id).color].sort().join(' ') : '');
  const mine = colours(leaderId);
  return [...own, ...lists.filter((l) => l.leader !== leaderId && colours(l.leader) === mine)];
}

/** Cards fewer than FLEX_SHARE of the reference lists run, among the list's own. */
export function flexCards(list: FieldList, reference: readonly FieldList[]): string[] {
  return Object.keys(list.cards)
    .filter((id) => reference.filter((l) => id in l.cards).length < FLEX_SHARE * reference.length)
    .sort();
}

let defaultIndex: CardIndex | null = null;
// The field's lists were checked against this same catalog when they were
// saved (scripts/fetch-field.ts), so a swap is held to the rules they met.
const cardIndex = () => (defaultIndex ??= indexCards(buildCatalog(pool)));

export function asDeck(leader: string, cards: Readonly<Record<string, number>>): Deck {
  return { id: 'field', name: 'field', leader, main: Object.entries(cards).map(([cardId, count]) => ({ cardId, count })) };
}

export interface Dealt {
  deck: DeckList;
  dealt: DealtList;
}

/** The computer's deck for a choice and a game's seed; the same seed deals the same deck. */
export function dealFieldList(choice: FieldChoice, seed: string, lists: readonly FieldList[] = fieldLists, index: CardIndex = cardIndex()): Dealt {
  const from = choiceLists(choice, lists);
  if (!from.length) throw new Error(`No tournament lists are saved for ${choice.leaderId}.`);
  const random = createRandomAPI(`field:${choice.leaderId}:${seed}`);
  // Sorted first so the pick depends on the lists, not the order they were saved in.
  const sorted = [...from].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
  const list = random.pick(sorted);
  const cards: Record<string, number> = { ...list.cards };
  const swaps: Swap[] = [];
  if (choice.variants === 'flex') {
    const reference = referenceLists(choice.leaderId, lists);
    const others = reference.filter((l) => l !== list);
    // A card more lists run is likelier to come in, as a player choosing among them would.
    const runBy = new Map<string, number>();
    for (const l of others) for (const id of Object.keys(l.cards)) if (!(id in list.cards)) runBy.set(id, (runBy.get(id) ?? 0) + 1);
    const wanted = MIN_SWAPS + Math.floor(random.random() * (MAX_SWAPS - MIN_SWAPS + 1));
    // A card held above the 4-copy limit (one whose own text allows any number) is left in.
    const outs = random.shuffle(flexCards(list, reference).filter((id) => list.cards[id]! <= 4));
    for (const out of outs) {
      if (swaps.length >= wanted) break;
      const candidates = [...runBy].filter(([id]) => !(id in cards)).sort((a, b) => (a[0] < b[0] ? -1 : 1));
      const copies = cards[out]!;
      for (const id of weightedOrder(candidates, random)) {
        const next = { ...cards };
        delete next[out];
        next[id] = copies;
        if (!checkDeck(asDeck(list.leader, next), index).legal) continue;
        delete cards[out];
        cards[id] = copies;
        swaps.push({ out, in: id, copies });
        break;
      }
    }
  }
  return {
    deck: { leader: list.leader, main: Object.entries(cards).flatMap(([id, n]) => Array<string>(n).fill(id)) },
    dealt: { leader: list.leader, event: { name: list.event.name, date: list.event.date, players: list.event.players }, placing: list.placing, swaps },
  };
}

const key = (l: FieldList) => `${l.event.date} ${l.event.id} ${l.placing ?? '-'} ${JSON.stringify(l.cards)}`;

/** The candidates in a seeded order, each drawn with weight its count. */
function weightedOrder(candidates: [string, number][], random: { random(): number }): string[] {
  const left = [...candidates];
  const order: string[] = [];
  while (left.length) {
    let roll = random.random() * left.reduce((s, [, w]) => s + w, 0);
    let at = 0;
    while (at < left.length - 1 && (roll -= left[at]![1]) >= 0) at++;
    order.push(left[at]![0]);
    left.splice(at, 1);
  }
  return order;
}

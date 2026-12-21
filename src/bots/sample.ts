// Fills a seat view's hidden cards with one guess at what they are, giving
// a whole engine state the bots can read and play forward. A guess only uses
// what the seat knows:
//
// - its own hidden cards (deck, face-down Life) are its deck list less every
//   copy it can see, in a random order;
// - the other player's hidden cards (hand, deck, face-down Life) are their
//   deck list less every copy shown, when the match has open deck lists;
//   otherwise a deck for their Leader: more copies of cards they have shown,
//   then cards their Leader may use, never more than 4 copies of a card.
//
// Hidden cards are dealt to the hidden places at random, so every way the
// unseen cards could lie is as likely as the rules make it.
//
// Each guess comes from its seed alone, so the same view and seed always give
// the same state.
import { createRandomAPI } from '@tcg/engine-core';
import { freeze } from 'immer';
import type { MatchState } from '@tcg/op-engine';
import { otherSeat, type Seat } from '../engine/adapter.ts';
import { cardsForLeader } from '../engine/decks.ts';
import { HIDDEN_CARD, type SeatView } from '../engine/seat-view.ts';

const MAX_COPIES = 4;
// How likely a card the other player has shown is a full set of 4 copies;
// otherwise a random number of further copies. Most decks run playsets.
const PLAYSET_CHANCE = 0.6;

type Random = { random(): number; shuffle<T>(items: T[]): T[] };

const poolByLeader = new Map<string, string[]>();
function leaderPool(leaderId: string): string[] {
  let pool = poolByLeader.get(leaderId);
  if (!pool) {
    pool = cardsForLeader(leaderId).map((card) => card.id);
    poolByLeader.set(leaderId, pool);
  }
  return pool;
}

export function fillHidden(view: SeatView, seed: string, opponentDeckList?: readonly string[]): MatchState {
  const state = structuredClone(view.state);
  const random: Random = createRandomAPI(`sample:${seed}`);
  for (const seat of [view.seat, otherSeat(view.seat)]) {
    const hiddenIds: string[] = [];
    const known = new Map<string, number>();
    for (const instance of Object.values(state.cards)) {
      if (instance.owner !== seat || instance.zone === 'leader') continue;
      if (instance.cardId === HIDDEN_CARD) hiddenIds.push(instance.instanceId);
      else known.set(instance.cardId, (known.get(instance.cardId) ?? 0) + 1);
    }
    if (hiddenIds.length === 0) continue;
    const leaderId = state.players[seat].leaderCardId;
    const deckList = seat === view.seat ? state.config.players[seat].mainDeck : opponentDeckList;
    const guess = deckList
      ? unseenCards(deckList, known, hiddenIds.length, leaderId, random)
      : guessDeck(leaderId, known, hiddenIds.length, random);
    random.shuffle(guess).forEach((cardId, i) => {
      state.cards[hiddenIds[i]!]!.cardId = cardId;
    });
    if (seat !== view.seat) {
      const shown = [...known].flatMap(([cardId, n]) => Array<string>(n).fill(cardId));
      state.config.players[seat] = { ...state.config.players[seat], mainDeck: [...shown, ...guess] };
    }
  }
  state.config.seed = `world:${seed}`;
  // The engine caches its slowest check (continuous costs) only on frozen
  // states, as every state it returns is; an unfrozen one is re-checked on
  // every read, which made simulated moves 20 times slower.
  return freeze(state, true);
}

/** A known deck list less the copies the seat can see. */
function unseenCards(
  deckList: readonly string[],
  known: ReadonlyMap<string, number>,
  count: number,
  leaderId: string,
  random: Random,
): string[] {
  const seen = new Map(known);
  const rest: string[] = [];
  for (const cardId of deckList) {
    const n = seen.get(cardId) ?? 0;
    if (n > 0) seen.set(cardId, n - 1);
    else rest.push(cardId);
  }
  // Effects can move cards between players or make new ones, so the counts
  // may not meet; the guess is cut or topped up from the Leader's cards.
  if (rest.length > count) return random.shuffle(rest).slice(0, count);
  if (rest.length < count) rest.push(...guessDeck(leaderId, known, count - rest.length, random));
  return rest;
}

/** A guess at count unseen cards of a deck for the Leader, given the copies already seen. */
export function guessDeck(
  leaderId: string,
  known: ReadonlyMap<string, number>,
  count: number,
  random: Random,
): string[] {
  const guess: string[] = [];
  const copies = new Map(known);
  const add = (cardId: string, n: number) => {
    const have = copies.get(cardId) ?? 0;
    const take = Math.max(0, Math.min(n, MAX_COPIES - have, count - guess.length));
    for (let i = 0; i < take; i++) guess.push(cardId);
    copies.set(cardId, have + take);
  };
  for (const [cardId, seen] of [...known].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const missing = MAX_COPIES - seen;
    if (missing <= 0) continue;
    add(cardId, random.random() < PLAYSET_CHANCE ? missing : Math.floor(random.random() * (missing + 1)));
  }
  const pool = random.shuffle([...leaderPool(leaderId)]);
  for (const cardId of pool) {
    if (guess.length >= count) break;
    add(cardId, MAX_COPIES);
  }
  // A Leader with too few cards of its own colours to fill the count: repeat
  // the pool past 4 copies rather than leave hidden cards blank.
  for (let i = 0; guess.length < count && pool.length > 0; i++) guess.push(pool[i % pool.length]!);
  return guess;
}

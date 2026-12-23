// What the Suggestions panel shows beside the board, built in the game's
// worker from the player's own seat only: the computer's likely deck types
// from the computer's cards the player has seen (the seat memory of
// src/bots/host.ts), and the plays Pro's search suggests for the player's
// seat (src/bots/suggest.ts).
import { otherSeat, type Match, type Seat } from '../engine/adapter.ts';
import { canSee } from '../engine/seat-view.ts';
import type { BotMemory } from '../bots/host.ts';
import type { Suggestions } from '../bots/suggest.ts';
import { savedDeckTypes, typeShares } from '../field/deck-types.ts';

/** A deck type at this share or more is named Confirmed, and its per-type plays are no longer shown. */
export const CONFIRMED_SHARE = 0.9;

export interface CoachTypes {
  /** The other player's Leader. */
  leaderId: string;
  /** Its tournament lists in the saved field. */
  lists: number;
  /** Each deck type in deckTypes()' order: its lists, the cards that name it, and its share now. */
  types: { lists: number; marks: string[]; share: number }[];
  /** The type at CONFIRMED_SHARE or more, when one is. */
  confirmed: number | null;
  /** True when no list of the Leader holds every copy seen. */
  fitsNoList: boolean;
  /** Copies of the other player's cards seen so far. */
  seen: number;
}

export interface CoachPlays {
  status: 'thinking' | 'done' | 'failed';
  suggestions: Suggestions | null;
  error?: string;
}

export interface Coach {
  /** Null when the saved field has no list for the other player's Leader. */
  types: CoachTypes | null;
  /** Null while the player has no decision to make. */
  plays: CoachPlays | null;
}

/**
 * Copies of the other player's cards the seat has seen, by card number: those
 * it sees now and those its memory kept after they were hidden again.
 */
export function seenCards(match: Match, seat: Seat, memory: BotMemory): Map<string, number> {
  const seen = new Map<string, number>();
  const add = (cardId: string) => seen.set(cardId, (seen.get(cardId) ?? 0) + 1);
  const other = otherSeat(seat);
  for (const instance of Object.values(match.state.cards)) {
    if (instance.owner === other && instance.zone !== 'leader' && canSee(seat, instance)) add(instance.cardId);
  }
  for (const cardId of Object.values(memory.revealed(match, seat))) add(cardId);
  return seen;
}

/** The other player's deck types and their shares from what the seat has seen; null for a Leader with no saved list. */
export function coachTypes(match: Match, seat: Seat, memory: BotMemory): CoachTypes | null {
  const leaderId = match.state.players[otherSeat(seat)].leaderCardId;
  const types = savedDeckTypes(leaderId);
  if (types.length === 0) return null;
  const seen = seenCards(match, seat, memory);
  const { shares, fitsNoList } = typeShares(types, seen);
  const confirmed = shares.findIndex((s) => s >= CONFIRMED_SHARE);
  return {
    leaderId,
    lists: types.reduce((n, t) => n + t.lists.length, 0),
    types: types.map((t, i) => ({ lists: t.lists.length, marks: t.marks.map((m) => m.cardId), share: shares[i]! })),
    confirmed: confirmed >= 0 ? confirmed : null,
    fitsNoList,
    seen: [...seen.values()].reduce((a, b) => a + b, 0),
  };
}

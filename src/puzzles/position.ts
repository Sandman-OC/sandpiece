// A lethal puzzle's start position as an engine match. The player is south
// and always to move, in their Main Phase; the opponent is north.
import { createTestMatchState, type FixtureCardEntry, type PlayerFixture } from '@tcg/op-engine';
import { produce } from 'immer';
import type { Match, Seat } from '../engine/adapter.ts';
import type { BoardCard, LethalPuzzleSpec, PuzzleSide } from '../mods/api.ts';
import '../sets/index.ts';

export const PLAYER: Seat = 'south';
export const DEFENDER: Seat = 'north';

/**
 * The card that fills Life given as a number and the deck below deckTop:
 * OP04-014, a cost 8 Character with no counter and no [Trigger], so a
 * filler card taken into hand cannot stop an attack and a Life card turned
 * over does nothing. It is never playable in a puzzle with less than 8 DON!!.
 */
export const FILLER_CARD = 'OP04-014';
export const DEFAULT_DECK_SIZE = 20;
export const DON_PER_PLAYER = 10;

function boardCard(entry: string | BoardCard, turn: number): FixtureCardEntry {
  if (typeof entry === 'string') return { cardId: entry, playedOnTurn: null };
  return {
    cardId: entry.card,
    rested: entry.rested ?? false,
    attachedDon: entry.don ?? 0,
    playedOnTurn: entry.playedThisTurn ? turn : null,
  };
}

function sideFixture(side: PuzzleSide, turn: number): PlayerFixture {
  const leader = typeof side.leader === 'string' ? { card: side.leader } : side.leader;
  const deckTop = side.deckTop ?? [];
  const deckSize = side.deckSize ?? DEFAULT_DECK_SIZE;
  const life = typeof side.life === 'number' ? Array.from({ length: side.life }, () => FILLER_CARD) : side.life;
  const characters = (side.characters ?? []).map((c) => boardCard(c, turn));
  const stage = side.stage === undefined ? null : boardCard(side.stage, turn);
  const attached = (leader.don ?? 0) + characters.reduce<number>((n, c) => n + ((c as { attachedDon?: number }).attachedDon ?? 0), 0);
  const onField = side.don.active + (side.don.rested ?? 0) + attached;
  return {
    leaderCardId: leader.card,
    hand: [...(side.hand ?? [])],
    deck: [...deckTop, ...Array.from({ length: Math.max(0, deckSize - deckTop.length) }, () => FILLER_CARD)],
    life,
    character: characters,
    stage,
    trash: [...(side.trash ?? [])],
    activeDon: side.don.active,
    restedDon: side.don.rested ?? 0,
    donDeckCount: side.don.deck ?? Math.max(0, DON_PER_PLAYER - onField),
  };
}

/** The puzzle's start position. Throws when the engine cannot set it up. */
export function puzzleMatch(puzzle: LethalPuzzleSpec): Match {
  const turn = puzzle.turn.number;
  const you = sideFixture(puzzle.you, turn);
  const opponent = sideFixture(puzzle.opponent, turn);
  const leaderDon = (side: PuzzleSide) => (typeof side.leader === 'string' ? 0 : (side.leader.don ?? 0));
  const leaderRested = (side: PuzzleSide) => (typeof side.leader === 'string' ? false : (side.leader.rested ?? false));
  let state = createTestMatchState(you, opponent, {
    seed: `puzzle:${puzzle.id}`,
    firstPlayer: puzzle.turn.youWentFirst ? PLAYER : DEFENDER,
    activeSeat: PLAYER,
    turnNumber: turn,
    fillerCardId: FILLER_CARD,
  });
  state = produce(state, (draft) => {
    for (const [seat, side] of [
      [PLAYER, puzzle.you],
      [DEFENDER, puzzle.opponent],
    ] as const) {
      const leader = draft.cards[draft.players[seat].leaderInstanceId]!;
      leader.attachedDon = leaderDon(side);
      leader.rested = leaderRested(side);
    }
    if (puzzle.showOpponentHand) {
      for (const id of draft.players[DEFENDER].hand) draft.cards[id]!.publicKnowledge = true;
    }
  });
  return { state };
}

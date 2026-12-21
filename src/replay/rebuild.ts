// Plays a record's game again: the match made from its settings, then each
// recorded command in turn, keeping the player's snapshot after each one.
import type { ProjectedPlayerState } from '@tcg/op-engine';
import { judgeView, type Match } from '../engine/adapter.ts';
import { applyAndSettle, COMPUTER_SEAT, seatSnapshot, startMatch } from '../game/host.ts';
import type { BoardSnapshot } from '../game/protocol.ts';
import type { GameRecord } from './record.ts';

export interface ReplayStep {
  /** The board as the player saw it: step 0 before the first move, step N after the Nth. */
  snapshot: BoardSnapshot;
  /** The computer's side with its hand and Life face up, for Show all cards. */
  computerSide: ProjectedPlayerState;
}

export interface Rebuilt {
  steps: ReplayStep[];
  /** Why the replay ends before its last recorded move, or null when it reaches it. */
  stopped: string | null;
  /** The match after the last step, or null when the game could not be set up. */
  final: Match | null;
}

function step(match: Match): ReplayStep {
  return {
    snapshot: seatSnapshot(match, null, { withMoves: false }),
    computerSide: judgeView(match).players[COMPUTER_SEAT],
  };
}

function olderVersion(record: GameRecord, what: string): string {
  return `This replay came from an older version of Sandpiece (${record.version}). ${what}`;
}

export function rebuild(record: GameRecord): Rebuilt {
  let match: Match;
  try {
    match = startMatch(record.settings, record.decks);
  } catch (error) {
    const reason = String((error as Error)?.message ?? error);
    return { steps: [], stopped: olderVersion(record, `This version cannot set up its game: ${reason}`), final: null };
  }
  const steps = [step(match)];
  for (const [i, command] of record.commands.entries()) {
    const next = applyAndSettle(match, command);
    if (next.refused) {
      const stopped = olderVersion(record, `This version refuses its move ${i + 1}, so the replay stops at step ${i}.`);
      return { steps, stopped, final: match };
    }
    match = next.match;
    steps.push(step(match));
  }
  return { steps, stopped: null, final: match };
}

// A game against the computer as Sandpiece keeps it for its replay: the
// settings the match was made from and every command both seats applied, in
// order. The engine draws all its randomness from the seed, so applying the
// same commands to the same match gives the same game again. The computer's
// moves are kept rather than asked for again, because Hard and Pro search
// against a clock and would not choose the same move twice.
import type { MatchFinishReason } from '@tcg/op-engine';
import type { DeckList, GameCommand } from '../engine/adapter.ts';
import type { DealtList } from '../field/deal.ts';
import type { GameSettings } from '../game/protocol.ts';
import type { Review } from './review.ts';

/**
 * Raised when a record's shape changes in a way an older viewer cannot read.
 * 2 added the review; a record of format 1 reads as one with no review.
 */
export const RECORD_FORMAT = 2;

// Set by vite.config.ts at build time; a run under Node has no build to name.
declare const __SANDPIECE_VERSION__: string | undefined;
export const SANDPIECE_VERSION = typeof __SANDPIECE_VERSION__ === 'string' ? __SANDPIECE_VERSION__ : 'development';

export interface GameResult {
  winner: 'player' | 'computer' | 'draw';
  reason: MatchFinishReason | null;
}

export interface GameRecord {
  format: number;
  id: string;
  /** The Sandpiece build that played the game. */
  version: string;
  /** When the game started, as an ISO date. */
  startedAt: string;
  settings: GameSettings;
  /**
   * Both deck lists as dealt. A deck built for a Leader is built again from
   * the seed only by the same version, so the list itself is kept.
   */
  decks: { player: DeckList; computer: DeckList };
  /** Which tournament list the computer was dealt, when its deck was one (src/field/deal.ts). */
  computerList?: DealtList;
  commands: GameCommand[];
  /** The game's turn number when it was last saved. */
  turns: number;
  /** Null while the game is unfinished, or when its tab closed before the end. */
  result: GameResult | null;
  /** A starred replay is kept past the newest 50. */
  starred?: boolean;
  /** True once the Suggestions panel showed the player suggested plays in this game. */
  suggested?: boolean;
  /** The replay review, as far as it got (src/replay/review.ts). */
  review?: Review;
}

export function newRecordId(startedAt: Date): string {
  return `${startedAt.getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** A record as a downloaded file holds it: the review with it, its star left out, as a star is this browser's own. */
export function shareText(record: GameRecord): string {
  const { starred: _starred, ...shared } = record;
  return JSON.stringify(shared);
}

/** Why a file cannot be opened as a replay, or null when it can. */
function problemWith(data: unknown): string | null {
  const notReplay = 'This file is not a Sandpiece replay.';
  if (!data || typeof data !== 'object') return notReplay;
  const r = data as Partial<GameRecord>;
  if (typeof r.format !== 'number') return notReplay;
  if (r.format > RECORD_FORMAT) return 'This replay was saved by a newer version of Sandpiece; update Sandpiece to watch it.';
  const isDeck = (d: unknown) =>
    !!d && typeof (d as DeckList).leader === 'string' && Array.isArray((d as DeckList).main) && (d as DeckList).main.every((c) => typeof c === 'string');
  if (
    typeof r.id !== 'string' ||
    typeof r.startedAt !== 'string' ||
    typeof r.version !== 'string' ||
    !r.settings ||
    typeof r.settings.seed !== 'string' ||
    (r.settings.order !== 'first' && r.settings.order !== 'second') ||
    !r.decks ||
    !isDeck(r.decks.player) ||
    !isDeck(r.decks.computer) ||
    !Array.isArray(r.commands) ||
    !r.commands.every((c) => !!c && typeof c === 'object' && typeof (c as GameCommand).type === 'string')
  ) {
    return notReplay;
  }
  return null;
}

/** Reads a replay file's text; throws with a sentence for the page when it is not one. */
export function parseRecord(text: string): GameRecord {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a Sandpiece replay.');
  }
  const problem = problemWith(data);
  if (problem) throw new Error(problem);
  const { review, ...record } = data as GameRecord;
  return {
    ...record,
    turns: typeof record.turns === 'number' ? record.turns : 0,
    result: record.result ?? null,
    // A review that does not read as one is dropped, and the game can be reviewed again.
    ...(isReview(review) ? { review } : {}),
  };
}

function isReview(review: unknown): review is Review {
  if (!review || typeof review !== 'object') return false;
  const r = review as Partial<Review>;
  return (
    (r.depth === 'quick' || r.depth === 'deep') &&
    typeof r.total === 'number' &&
    Array.isArray(r.moves) &&
    r.moves.every((m) => !!m && typeof m.move === 'number' && typeof m.playedText === 'string' && (m.mark === null || ['best', 'close', 'costly'].includes(m.mark)))
  );
}

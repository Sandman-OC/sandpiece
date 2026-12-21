// Sandpiece's mod API, version 1. A mod's TypeScript files import from here
// as '@sandpiece/mod-api'; docs/MODDING.md describes every field.
//
// A mod never receives the match itself. A puzzle is data the loader checks
// and the engine sets up; a bot is a function that gets its own seat's view
// (cards it could not see are masked) and the moves it may make.
import type { EngineCommand, MatchState, PlayerView } from '@tcg/op-engine';
import { evaluate } from '../bots/evaluate.ts';
import { fillHidden } from '../bots/sample.ts';
import {
  applyMove,
  isFinished,
  legalMoves,
  otherSeat,
  seatsToMove,
  type ChoiceSpec,
  type Match,
  type Move,
  type Seat,
} from '../engine/adapter.ts';
import { HIDDEN_CARD, type SeatView } from '../engine/seat-view.ts';
import { projectStateForSeat } from '@tcg/op-engine';

export const MOD_API_VERSION = 1;

// ---------------------------------------------------------------- puzzles

/** A card on the board: its card number, and how it stands. */
export interface BoardCard {
  card: string;
  rested?: boolean;
  /** DON!! cards given to it. */
  don?: number;
  /** Played this turn: it cannot attack unless it has [Rush]. */
  playedThisTurn?: boolean;
}

export interface PuzzleSide {
  leader: string | Omit<BoardCard, 'playedThisTurn'>;
  /** Up to 5 Characters. */
  characters?: (string | BoardCard)[];
  stage?: string | Omit<BoardCard, 'don' | 'playedThisTurn'>;
  hand?: string[];
  /** Life cards, top first; a number gives that many cards with no counter and no [Trigger]. */
  life: string[] | number;
  don: {
    /** Active DON!! in the cost area. */
    active: number;
    /** Rested DON!! in the cost area. */
    rested?: number;
    /** Left in the DON!! deck; by default 10 less every DON!! on the field. */
    deck?: number;
  };
  /** The top cards of the deck, top first. The rest are cards with no counter and no [Trigger]. */
  deckTop?: string[];
  /** Cards in the deck, deckTop included; at least 1 more than deckTop so no draw empties it. Default 20. */
  deckSize?: number;
  trash?: string[];
}

export interface LethalPuzzleSpec {
  /** Unique within the mod: lowercase words joined by hyphens. */
  id: string;
  title: string;
  /** One or two sentences in your own words, shown under the title. Never a card's text. */
  summary: string;
  /** 1 (easiest) to 5. */
  difficulty: 1 | 2 | 3 | 4 | 5;
  /** Whose turn: always yours, the turn of this number. Turns 1 and 2 forbid attacks, so 3 or more. */
  turn: { number: number; youWentFirst: boolean };
  goal: 'win-this-turn';
  you: PuzzleSide;
  opponent: PuzzleSide;
  /** Whether the opponent's hand is shown face up, to you and to bots. */
  showOpponentHand: boolean;
  /** Shown on request, before the answer. */
  hint: string;
}

export interface LethalPuzzle extends LethalPuzzleSpec {
  readonly kind: 'lethal-puzzle';
  readonly api: typeof MOD_API_VERSION;
}

/** A lethal puzzle: win this turn against the defender's best answers. */
export function defineLethalPuzzle(spec: LethalPuzzleSpec): LethalPuzzle {
  return { ...spec, kind: 'lethal-puzzle', api: MOD_API_VERSION };
}

// ---------------------------------------------------------------- bots

export type { Match, Move, Seat, ChoiceSpec, SeatView, MatchState, PlayerView, EngineCommand };
export { HIDDEN_CARD };

/** What a bot is told when it is asked for a move. */
export interface BotContext {
  seat: Seat;
  opponent: Seat;
  /** The match as this seat sees it: every card it could not see has the card number HIDDEN_CARD. */
  view: SeatView;
  /** The board as this seat sees it, with every card's current power and cost. */
  board: PlayerView;
  /** Every move the bot may make now. Answer with one of them. */
  moves: Move[];
  /** A number from 0 to 1, drawn from the game's seed: the same game replays the same way. */
  random(): number;
  /**
   * A whole match filled in from this seat's view: every hidden card dealt
   * from a guess (your own deck list less what you have seen; for the other
   * player, cards their Leader can use). Each call deals a new guess. Play
   * moves forward in it with the sim functions below.
   */
  guess(): Match;
}

/**
 * A bot's answer: one of the moves, or its id. For a prompt that asks for a
 * pick of cards, a resolvePrompt command naming any pick the prompt allows.
 */
export type BotAnswer = Move | string | Extract<EngineCommand, { type: 'resolvePrompt' }>;

export interface BotSpec {
  /** Unique within the mod: lowercase words joined by hyphens. */
  id: string;
  name: string;
  description: string;
  choose(context: BotContext): BotAnswer;
}

export interface ModBot extends BotSpec {
  readonly kind: 'bot';
  readonly api: typeof MOD_API_VERSION;
}

/** A computer opponent: the arena and the practice checks play it. */
export function defineBot(spec: BotSpec): ModBot {
  return { ...spec, kind: 'bot', api: MOD_API_VERSION };
}

/** Playing moves forward in a match a bot made with guess(). */
export const sim = {
  /** The seat with a move to make, or null once the game is over. */
  toMove(match: Match): Seat | null {
    return seatsToMove(match)[0] ?? null;
  },
  moves(match: Match, seat: Seat): Move[] {
    return legalMoves(match, seat);
  },
  /** The match after the move, or null when the engine refuses it. */
  play(match: Match, move: Move | Move['command']): Match | null {
    const result = applyMove(match, move);
    return result.accepted ? result.match : null;
  },
  finished(match: Match): boolean {
    return isFinished(match);
  },
  winner(match: Match): Seat | null {
    return match.state.winner;
  },
  /** The built-in hard bot's score of a position for a seat: life, hand and board, in power units. */
  score(match: Match, seat: Seat): number {
    return evaluate(match.state, seat);
  },
  /** A position's board as one seat would see it, powers and costs worked out. */
  board(match: Match, seat: Seat): PlayerView {
    return projectStateForSeat(match.state, seat);
  },
  otherSeat,
};

/**
 * Builds a bot's context; the arena and the practice checks use it. The board
 * comes from the engine's projection of the real match for this seat, which
 * the seat's masked view cannot give, and is worked out only when read.
 */
export function botContext(options: {
  view: SeatView;
  moves: Move[];
  board: () => PlayerView;
  random: () => number;
  seed: string;
}): BotContext {
  const { view, moves, random, seed } = options;
  let guesses = 0;
  let board: PlayerView | null = null;
  return {
    seat: view.seat,
    opponent: otherSeat(view.seat),
    view,
    get board() {
      return (board ??= options.board());
    },
    moves,
    random,
    guess: () => ({ state: fillHidden(view, `${seed}:guess:${guesses++}`) }),
  };
}

// The messages between the page and a bot's Web Worker. A request carries
// the seat's masked view and its legal moves, never the match itself; the
// reply names one of those moves, or a pick of cards for a prompt that asks
// for one.
import type { EngineCommand } from '@tcg/op-engine';
import type { Move } from '../engine/adapter.ts';
import type { SeatView } from '../engine/seat-view.ts';
import type { ScoreWeights } from './evaluate.ts';
import type { PlanStep } from './plan.ts';
import type { SearchPart } from './search.ts';
import type { TreePart } from './tree.ts';

// pro-sampling is pro as it was before its tree search (search.ts's flat
// search), kept as an Arena entrant to measure pro against; the board does
// not offer it.
export type BotLevel = 'easy' | 'medium' | 'hard' | 'pro' | 'pro-sampling';
export const BOT_LEVELS: readonly BotLevel[] = ['easy', 'medium', 'hard', 'pro', 'pro-sampling'];

/** Guesses at the hidden cards pro weighs each move across. */
export const PRO_GUESSES = 12;

export interface BotBudget {
  /** Wall-clock time a searching bot (hard, pro) may think about one move. */
  ms: number;
  /**
   * Engine commands a searching bot may simulate for one move. With ms set to
   * Infinity this alone limits the search, and the choice no longer depends
   * on how fast the computer is: the benchmarks and tests use it.
   */
  steps: number;
}

// A searching bot searches once for its turn's plan and searches again only
// when the game leaves it (plan.ts), so these are mostly spent once or twice
// a turn. A desktop simulates 10 to 40 commands a second, depending on the
// cards in play, and may stop at the time before the steps; a phone, several
// times slower, stops at the time with fewer lines weighed. Pro's steps are
// shared out across the bot workers it splits its guesses over: on a desktop
// with 12 workers each gets 300, which the slowest positions measured (about
// 10 commands a second) still finish within the 30 seconds.
export const DEFAULT_BUDGETS: Record<BotLevel, BotBudget> = {
  easy: { ms: 0, steps: 0 },
  medium: { ms: 0, steps: 0 },
  hard: { ms: 10000, steps: 400 },
  pro: { ms: 30000, steps: 3600 },
  'pro-sampling': { ms: 30000, steps: 3600 },
};

export interface BotRequest {
  level: BotLevel;
  /** Every random choice the bot makes comes from this. */
  seed: string;
  budget: BotBudget;
  view: SeatView;
  moves: Move[];
  /**
   * The other player's deck list, sent only when the match was set up with
   * open deck lists, as some events play. Otherwise the bot guesses it.
   */
  opponentDeckList?: string[];
  /**
   * The other player's cards the seat saw earlier and can no longer see, by
   * instance id, as the page's memory of the match keeps them (host.ts):
   * cards revealed by a search, a [Trigger] or a cost, and cards that left
   * the board or the trash for a hand, deck or Life. Only pro reads it.
   */
  revealed?: Record<string, string>;
  /** The plan the bot's last reply this turn left, which only hard and pro make. */
  plan?: PlanStep[];
  /**
   * The guesses this worker weighs when the page splits one pro search
   * across several workers (splitRequest); the reply then carries a part.
   */
  guesses?: number[];
  /**
   * A move a suggestion or a weighing must weigh whatever its rules and
   * candidate limit, as a replay review weighs the player's own move. Moves
   * asked for by bots never carry it.
   */
  keep?: BotDecision;
  /**
   * The weights pro scores positions with in place of its own (evaluate.ts),
   * for the score's tuning and its gate (scripts/tune-score.ts); the board
   * never sends them. Only pro reads them.
   */
  weights?: ScoreWeights;
}

export type BotDecision =
  | { moveId: string }
  /** A pick of cards for a prompt one of the moves answers, as chooseMove builds. */
  | { command: Extract<EngineCommand, { type: 'resolvePrompt' }> };

export interface BotStats {
  /** Engine commands simulated while choosing. */
  steps: number;
  /** Hidden-card guesses the choice was weighed across. */
  samples: number;
  /** Lines of play the hard bot finished and scored. */
  lines: number;
  /** Lines pro scored at the end of its own turn, before playing on through the reply. */
  ownTurnLines?: number;
  /** True when a line won in every guess. */
  sureWin: boolean;
  /** True when the move came from the plan, with no search. */
  followedPlan: boolean;
  ms: number;
}

export interface BotReply {
  decision: BotDecision;
  stats: BotStats;
  plan?: PlanStep[];
  /** What one worker of a split search found, which mergeReplies turns into the decision. */
  part?: TreePart | SearchPart;
}

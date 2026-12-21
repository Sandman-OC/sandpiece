// A seeded computer player that picks among the adapter's legal moves, and a
// loop that plays a match on with it. The every-card harness and the
// computer-games run use it to drive the engine; any move the engine then
// refuses is an illegal move: the adapter offered something the rules forbid.
import { createRandomAPI } from '@tcg/engine-core';
import {
  applyMove,
  isFinished,
  judgePrompts,
  legalMoves,
  seatsToMove,
  settleJudgePrompts,
  type Match,
  type Move,
} from './adapter.ts';

export interface PlayoutProblem {
  kind: 'illegal-move' | 'engine-threw' | 'stuck';
  detail: string;
  turn: number;
}

export interface PlayoutResult {
  match: Match;
  moves: number;
  /** Prompts the engine handed to its judge because it cannot run that effect. */
  judgePrompts: number;
  problems: PlayoutProblem[];
  /** Every move applied, in order. */
  history: Move[];
}

export interface PlayoutOptions {
  seed: string | number;
  maxMoves: number;
  /** Stops early, before choosing the next move, once this returns true. */
  until?: (match: Match) => boolean;
  /** Called after each accepted move. */
  onMove?: (move: Move, before: Match, after: Match) => void;
}

// Attacks end games; ending the turn early makes them drag. The weights keep
// random play moving toward a finish without ever leaving a legal move out.
function weight(move: Move): number {
  // A counter given to a card outside the battle (rule 7-1-3-1-1) is listed
  // once for each such card; kept rare, it does not crowd out the counter
  // that saves the card attacked.
  if (move.command.counterTargetId !== undefined) return 0.1;
  switch (move.command.type) {
    case 'declareAttack':
      return 4;
    case 'endTurn':
      return 0.5;
    default:
      return 1;
  }
}

export function pickMove(moves: readonly Move[], random: () => number): Move {
  const total = moves.reduce((sum, m) => sum + weight(m), 0);
  let roll = random() * total;
  for (const m of moves) {
    roll -= weight(m);
    if (roll < 0) return m;
  }
  return moves[moves.length - 1]!;
}

export function playOut(start: Match, options: PlayoutOptions): PlayoutResult {
  const random = createRandomAPI(`playout:${options.seed}`);
  let match = start;
  let moves = 0;
  let judged = 0;
  const problems: PlayoutProblem[] = [];
  const history: Move[] = [];
  const turn = () => match.state.turnNumber;
  try {
    while (!isFinished(match) && moves < options.maxMoves) {
      if (options.until?.(match)) break;
      if (judgePrompts(match).length > 0) {
        judged += judgePrompts(match).length;
        match = settleJudgePrompts(match);
        continue;
      }
      const seat = seatsToMove(match)[0];
      const choices = seat ? legalMoves(match, seat) : [];
      if (!seat || choices.length === 0) {
        problems.push({ kind: 'stuck', detail: `no legal move in phase ${match.state.phase}`, turn: turn() });
        break;
      }
      const move = pickMove(choices, () => random.random());
      const result = applyMove(match, move);
      moves++;
      if (!result.accepted) {
        problems.push({ kind: 'illegal-move', detail: `${move.label}: ${result.reason}`, turn: turn() });
        break;
      }
      options.onMove?.(move, match, result.match);
      history.push(move);
      match = result.match;
    }
  } catch (error) {
    problems.push({ kind: 'engine-threw', detail: String((error as Error)?.stack ?? error).slice(0, 600), turn: turn() });
  }
  return { match, moves, judgePrompts: judged, problems, history };
}

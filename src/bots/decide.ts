// One bot decision, from what the seat may know to the move it makes. This
// runs inside the bot's Web Worker; tests and scripts call it directly.
//
// - easy: the engine's life-race style, and one move in four a random legal
//   move instead;
// - medium: the engine's balanced style, its strongest fixed-rule bot;
// - hard: searches the rest of its turn across 4 guesses at the hidden cards
//   (search.ts);
// - pro: searches through the other player's reply turn too, across 12
//   guesses, more moves and a longer budget. Its guesses are dealt from the
//   tournament lists for the other player's Leader (field.ts) and keep the
//   cards it saw revealed earlier (host.ts's memory).
//
// The engine's styles read a whole match state, so every level reads one
// filled in from the seat view by a guess (sample.ts): none of them ever sees
// the other player's real hidden cards. Every level chooses only among the
// moves sense.ts leaves.
import { createRandomAPI } from '@tcg/engine-core';
import { AGGRESSIVE, BALANCED, styleCommand, toDecision, withheldEffects } from './policy.ts';
import type { BotDecision, BotReply, BotRequest } from './protocol.ts';
import { savedField } from './field.ts';
import { fillHidden, type GuessGuide } from './sample.ts';
import { HARD, PRO, searchTurn } from './search.ts';
import { sensibleMoves } from './sense.ts';

// How often the easy bot plays a random legal move in place of its style's.
export const EASY_RANDOM_MOVE = 0.25;

export function decide(request: BotRequest): BotReply {
  const started = performance.now();
  const { level, seed, view } = request;
  if (request.moves.length === 0) throw new Error('A bot was asked to move with no legal moves.');
  const guide: GuessGuide = level === 'pro' ? { field: savedField(), ...(request.revealed ? { revealed: request.revealed } : {}) } : {};
  const guess = fillHidden(view, `${seed}:0`, request.opponentDeckList, guide);
  const moves = sensibleMoves(guess, view.seat, request.moves);
  const stats = { steps: 0, samples: 1, lines: 0, sureWin: false, followedPlan: false };
  let decision: BotDecision;
  let plan: BotReply['plan'];
  if (level === 'hard' || level === 'pro') {
    const profile = level === 'pro' ? PRO : HARD;
    const result = searchTurn(view, moves, seed, request.budget, profile, request.opponentDeckList, request.plan, guide);
    decision = result.decision;
    plan = result.plan;
    Object.assign(stats, {
      steps: result.steps,
      samples: result.samples,
      lines: result.lines,
      sureWin: result.sureWin,
      followedPlan: result.followedPlan,
    });
  } else {
    const random = createRandomAPI(`${seed}:${level}`);
    if (level === 'easy' && random.random() < EASY_RANDOM_MOVE) {
      decision = { moveId: moves[Math.floor(random.random() * moves.length)]!.id };
    } else {
      const command = styleCommand(guess, view.seat, level === 'easy' ? AGGRESSIVE : BALANCED, withheldEffects(guess, view.seat, moves));
      decision = toDecision(command, moves) ?? { moveId: moves[0]!.id };
    }
  }
  return { decision, stats: { ...stats, ms: Math.round(performance.now() - started) }, ...(plan?.length ? { plan } : {}) };
}

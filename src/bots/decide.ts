// One bot decision, from what the seat may know to the move it makes. This
// runs inside the bot's Web Worker; tests and scripts call it directly.
//
// - easy: the engine's life-race style, and one move in four a random legal
//   move instead;
// - medium: the engine's balanced style, its strongest fixed-rule bot;
// - hard: searches the rest of its turn across 4 guesses at the hidden cards
//   (search.ts);
// - pro: grows a tree over its own moves across 12 guesses (tree.ts),
//   playing each line on through the other player's reply in both engine
//   styles; it also searches its answers in the other player's turn and its
//   redraw. Its guesses are dealt from the tournament lists for the other
//   player's Leader (field.ts) and keep the cards it saw revealed earlier
//   (host.ts's memory). The page may split its guesses across several
//   workers (splitRequest) and merge their replies (mergeReplies);
// - pro-sampling: pro as it was before its tree, the flat search of
//   search.ts, kept for the Arena to measure pro against; it splits as pro
//   does.
//
// The engine's styles read a whole match state, so every level reads one
// filled in from the seat view by a guess (sample.ts): none of them ever sees
// the other player's real hidden cards. Every level chooses only among the
// moves sense.ts leaves.
import { createRandomAPI } from '@tcg/engine-core';
import { AGGRESSIVE, BALANCED, styleCommand, toDecision, withheldEffects } from './policy.ts';
import { PRO_GUESSES, type BotDecision, type BotReply, type BotRequest } from './protocol.ts';
import { savedField } from './field.ts';
import { fillHidden, type GuessGuide } from './sample.ts';
import { HARD, mergeParts, PRO_SAMPLING, searchShare, searchTurn, type SearchPart, type SearchResult } from './search.ts';
import { mergeTree, proSearch, type TreePart } from './tree.ts';
import { sensibleMoves } from './sense.ts';

// How often the easy bot plays a random legal move in place of its style's.
export const EASY_RANDOM_MOVE = 0.25;

export function decide(request: BotRequest): BotReply {
  const started = performance.now();
  const { level, seed, view } = request;
  if (request.moves.length === 0) throw new Error('A bot was asked to move with no legal moves.');
  const guide: GuessGuide = level === 'pro' || level === 'pro-sampling' ? { field: savedField(), ...(request.revealed ? { revealed: request.revealed } : {}) } : {};
  const guess = fillHidden(view, `${seed}:0`, request.opponentDeckList, guide);
  const moves = sensibleMoves(guess, view.seat, request.moves);
  if (level === 'pro') {
    const found = proSearch(view, moves, seed, request.budget, request.opponentDeckList, request.plan ?? [], guide, request.guesses, request.weights);
    if (!('roots' in found)) return searchReply(found, started);
    if (!request.guesses) return searchReply(mergeTree([found]), started);
    // The balanced style's pick stands as the decision should the page not merge this part.
    const stats = { steps: found.steps, samples: found.dealt.length, lines: 0, sureWin: false, followedPlan: false };
    return { decision: found.candidates[0]!, stats: { ...stats, ms: Math.round(performance.now() - started) }, part: found };
  }
  if (level === 'pro-sampling' && request.guesses) {
    const found = searchShare(view, moves, seed, request.budget, PRO_SAMPLING, request.opponentDeckList, request.plan ?? [], request.guesses, guide);
    if (!('rounds' in found)) return searchReply(found, started);
    const stats = { steps: found.steps, samples: request.guesses.length, lines: 0, sureWin: false, followedPlan: false };
    return { decision: found.candidates[0]!, stats: { ...stats, ms: Math.round(performance.now() - started) }, part: found };
  }
  if (level === 'hard' || level === 'pro-sampling') {
    const profile = level === 'pro-sampling' ? PRO_SAMPLING : HARD;
    return searchReply(searchTurn(view, moves, seed, request.budget, profile, request.opponentDeckList, request.plan, guide), started);
  }
  const random = createRandomAPI(`${seed}:${level}`);
  let decision: BotDecision;
  if (level === 'easy' && random.random() < EASY_RANDOM_MOVE) {
    decision = { moveId: moves[Math.floor(random.random() * moves.length)]!.id };
  } else {
    const command = styleCommand(guess, view.seat, level === 'easy' ? AGGRESSIVE : BALANCED, withheldEffects(guess, view.seat, moves));
    decision = toDecision(command, moves) ?? { moveId: moves[0]!.id };
  }
  const stats = { steps: 0, samples: 1, lines: 0, sureWin: false, followedPlan: false };
  return { decision, stats: { ...stats, ms: Math.round(performance.now() - started) } };
}

function searchReply(result: SearchResult, started: number): BotReply {
  const stats = {
    steps: result.steps,
    samples: result.samples,
    lines: result.lines,
    ...(result.ownTurnLines === undefined ? {} : { ownTurnLines: result.ownTurnLines }),
    sureWin: result.sureWin,
    followedPlan: result.followedPlan,
    ms: Math.round(performance.now() - started),
  };
  return { decision: result.decision, stats, ...(result.plan.length ? { plan: result.plan } : {}) };
}

/**
 * A pro or pro-sampling request as the requests for up to `workers` workers,
 * each weighing every workers-th guess of the same view, moves and seed. Any
 * other level, or one worker, is not split.
 */
export function splitRequest(request: BotRequest, workers: number): BotRequest[] {
  const parts = Math.min(workers, PRO_GUESSES);
  if ((request.level !== 'pro' && request.level !== 'pro-sampling') || parts <= 1) return [request];
  return Array.from({ length: parts }, (_, k) => ({
    ...request,
    guesses: Array.from({ length: PRO_GUESSES }, (_, s) => s).filter((s) => s % parts === k),
  }));
}

/** One reply from the replies to splitRequest's requests, in any order. */
export function mergeReplies(replies: readonly BotReply[]): BotReply {
  const ms = Math.max(...replies.map((r) => r.stats.ms));
  const parts = replies.flatMap((r) => (r.part ? [r.part] : []));
  // A position with nothing to search gives every worker the same decision.
  if (parts.length < replies.length) return replies.find((r) => !r.part)!;
  const trees = parts.filter((p): p is TreePart => 'roots' in p);
  const merged = trees.length === parts.length ? mergeTree(trees) : mergeParts(parts as SearchPart[], PRO_SAMPLING);
  const reply = searchReply(merged, performance.now());
  return { ...reply, stats: { ...reply.stats, ms } };
}

/**
 * One decision split across `workers` as the page splits it, its parts asked
 * one after another in this thread, for scripts that measure the board's
 * search without its workers.
 */
export function decideSplit(request: BotRequest, workers: number): BotReply {
  const parts = splitRequest(request, workers);
  return parts.length === 1 ? decide(parts[0]!) : mergeReplies(parts.map(decide));
}

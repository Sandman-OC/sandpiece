// Suggested plays for a seat: Pro's tree search (tree.ts) run for that seat
// from its own seat view, as the computer's Pro would search its move, but
// kept whole rather than turned into one choice. It runs in a bot worker, a
// pass at a time so the worker can stop it between passes, and its parts
// from several workers are added up on the game's side (mergeSuggestions).
//
// What comes back for each move weighed: its average value over the passes
// through it, from 0 (a loss) to 1 (a win), and in how many guesses it scored
// best; and, for each deck type of the other player's Leader that a guess
// dealt from, the move that scored best in that type's guesses. Like Pro's
// own choice, none of this is a proven best move (see tree.ts).
import { otherSeat, type Move } from '../engine/adapter.ts';
import { savedDeckTypes } from '../field/deck-types.ts';
import { listSource, savedField } from './field.ts';
import { PRO_GUESSES, type BotDecision, type BotRequest } from './protocol.ts';
import { fillHidden, type GuessGuide } from './sample.ts';
import { sensibleMoves } from './sense.ts';
import { meanValue, priorValue, rankRoots, rootTotals, treeSearch, type TreePart } from './tree.ts';

/** The plays a suggestion lists, best first. */
export const SUGGESTED_MOVES = 3;

/** What one worker's share of a suggestion found. */
export interface SuggestPart {
  /** The moves weighed, the same in every part of one suggestion. */
  candidates: BotDecision[];
  /** The search, or null when there was nothing to search: one move, or a step the search does not weigh. */
  tree: TreePart | null;
  /** The deck type, by its place in deckTypes(), of the tournament list each dealt guess gave the other player. */
  guessTypes: Record<number, number>;
}

/** A suggestion's search, one step at a time. */
export interface SuggestRun {
  steps(): Generator<void, void, void>;
  part(): SuggestPart;
}

/** Starts the suggestion a request asks for; the request is a pro request for the seat, with no plan. */
export function startSuggest(request: BotRequest): SuggestRun {
  const { view, seed } = request;
  if (request.moves.length === 0) throw new Error('A suggestion was asked for with no legal moves.');
  const guide: GuessGuide = { field: savedField(), ...(request.revealed ? { revealed: request.revealed } : {}) };
  const guess = fillHidden(view, `${seed}:0`, request.opponentDeckList, guide);
  const sensible = sensibleMoves(guess, view.seat, request.moves);
  // A kept move the rules took off is weighed all the same.
  const kept = request.keep && 'moveId' in request.keep ? request.keep.moveId : null;
  const moves = kept && !sensible.some((m) => m.id === kept) ? [...sensible, ...request.moves.filter((m) => m.id === kept)] : sensible;
  const leader = view.state.players[otherSeat(view.seat)].leaderCardId;
  const guessTypes: Record<number, number> = {};
  const picked = (i: number, list: readonly string[]) => {
    const source = listSource(list);
    const type = source ? savedDeckTypes(leader).findIndex((t) => t.lists.includes(source)) : -1;
    if (type >= 0) guessTypes[i] = type;
  };
  const guesses = request.guesses ?? Array.from({ length: PRO_GUESSES }, (_, i) => i);
  const found = treeSearch(view, moves, seed, request.budget, request.opponentDeckList, [], guide, guesses, picked, request.keep);
  if ('result' in found) {
    const part: SuggestPart = { candidates: [found.result.decision], tree: null, guessTypes: {} };
    return { *steps() {}, part: () => part };
  }
  const { search } = found;
  return {
    steps: () => search.steps(),
    part: () => {
      const tree = search.part();
      return { candidates: tree.candidates, tree, guessTypes: { ...guessTypes } };
    },
  };
}

/** A whole suggestion in this thread, for tests and scripts. */
export function suggest(request: BotRequest): SuggestPart {
  const run = startSuggest(request);
  for (const _ of run.steps());
  return run.part();
}

export interface SuggestedMove {
  decision: BotDecision;
  /** The average value of the passes through it, 0 a loss and 1 a win; its sweep score with none; null when nothing was searched. */
  score: number | null;
  /** Passes through it. */
  visits: number;
  /** Guesses in which it scored best of the moves weighed there. */
  bestIn: number;
  /** True when one line through it won in every guess. */
  sure: boolean;
}

export interface Suggestions {
  /** Up to SUGGESTED_MOVES moves, best first, ranked as Pro ranks its own. */
  moves: SuggestedMove[];
  /** Guesses with a finished pass, which bestIn counts out of. */
  guesses: number;
  /** Each deck type a guess dealt from, its place in deckTypes(), and the move that scored best in that type's guesses. */
  byType: { type: number; decision: BotDecision; guesses: number }[];
  /** Engine commands the parts simulated. */
  steps: number;
}

// The play a decision makes, the same for one card played into any open
// slot: which slot a Character takes changes nothing the search can score,
// so slot variants would otherwise fill the list with one play.
export function playKey(decision: BotDecision, moves: readonly Move[]): string {
  if (!('moveId' in decision)) return JSON.stringify(decision.command);
  const command = moves.find((m) => m.id === decision.moveId)?.command;
  return command?.type === 'playCard' ? `play:${command.instanceId}` : decision.moveId;
}

/**
 * The suggestion from every part of one search, in any order. Given the
 * request's moves, a card played into different slots counts as one play,
 * shown as its best ranked slot.
 */
export function mergeSuggestions(parts: readonly SuggestPart[], moves: readonly Move[] = []): Suggestions {
  const trees = parts.flatMap((p) => (p.tree ? [p.tree] : []));
  if (trees.length === 0 || trees.length < parts.length) {
    const decision = parts[0]!.candidates[0]!;
    return { moves: [{ decision, score: null, visits: 0, bestIn: 0, sure: false }], guesses: 0, byType: [], steps: 0 };
  }
  const { candidates, totals } = rootTotals(trees);
  const order = rankRoots(totals);
  const place = new Map(order.map((c, i) => [c, i]));
  const shown = new Map<string, number>();
  for (const c of order) {
    const key = playKey(candidates[c]!, moves);
    if (!shown.has(key)) shown.set(key, c);
  }
  const shownAs = candidates.map((d) => shown.get(playKey(d, moves))!);
  // The best of some moves' values, a tie to the better ranked.
  const bestOf = (values: readonly { visits: number; value: number }[]) => {
    let best = -1;
    for (const [c, v] of values.entries()) {
      if (v.visits === 0) continue;
      if (best < 0) {
        best = c;
        continue;
      }
      const a = v.value / v.visits;
      const b = values[best]!.value / values[best]!.visits;
      if (a > b || (a === b && place.get(c)! < place.get(best)!)) best = c;
    }
    return best;
  };
  const bestIn = candidates.map(() => 0);
  let guesses = 0;
  const typeValues = new Map<number, { values: { visits: number; value: number }[]; guesses: number }>();
  const guessTypes = Object.assign({}, ...parts.map((p) => p.guessTypes)) as Record<number, number>;
  for (const tree of trees) {
    for (const [slot, guess] of tree.guesses.entries()) {
      const values = tree.roots.map((r) => r.byGuess[slot]!);
      const best = bestOf(values);
      if (best < 0) continue;
      guesses++;
      bestIn[shownAs[best]!]!++;
      const type = guessTypes[guess];
      if (type === undefined) continue;
      const sum = typeValues.get(type) ?? { values: candidates.map(() => ({ visits: 0, value: 0 })), guesses: 0 };
      values.forEach((v, c) => {
        sum.values[c]!.visits += v.visits;
        sum.values[c]!.value += v.value;
      });
      sum.guesses++;
      typeValues.set(type, sum);
    }
  }
  const top = [...shown.values()].slice(0, SUGGESTED_MOVES).map((c): SuggestedMove => {
    const t = totals[c]!;
    return {
      decision: candidates[c]!,
      score: t.visits ? meanValue(t) : t.priors ? priorValue(t) : null,
      visits: t.visits,
      bestIn: bestIn[c]!,
      sure: t.sure,
    };
  });
  const byType = [...typeValues]
    .sort(([a], [b]) => a - b)
    .map(([type, sum]) => ({ type, decision: candidates[shownAs[bestOf(sum.values)]!]!, guesses: sum.guesses }));
  return { moves: top, guesses, byType, steps: trees.reduce((n, t) => n + t.steps, 0) };
}

// A replay's review: each of the player's decisions with more than one move,
// weighed again from the player's seat view as it was then, and the move made
// marked Best, Close or Costly against the best move the search found.
//
// - quick: the five rules of src/bots/sense.ts and Hard's search
//   (weighMoves), one decision to a bot worker at a time;
// - deep: the rules and Pro's search, the suggestion the Suggestions panel
//   asks for (src/bots/suggest.ts), each decision split across every worker.
//
// The game is played again from the record as the live game played it, with
// the player's seat memory kept the same way (host.ts's BotMemory), so each
// request holds only what the player could see or had seen: Show all cards
// changes nothing here. The move made is always weighed, even where the
// rules or the candidate limit would leave it out (BotRequest.keep).
import { moveId, playerView, seatsToMove, type GameCommand, type Match, type Move } from '../engine/adapter.ts';
import { BotMemory, botRequest } from '../bots/host.ts';
import { decisionCommand } from '../bots/policy.ts';
import { DEFAULT_BUDGETS, type BotBudget, type BotDecision, type BotRequest } from '../bots/protocol.ts';
import { fillHidden } from '../bots/sample.ts';
import { weighMoves, type WeighedMoves } from '../bots/search.ts';
import { ruleMiss, type SenseRule } from '../bots/sense.ts';
import { playKey, suggest, type SuggestPart } from '../bots/suggest.ts';
import { meanValue, priorValue, rankRoots, rootTotals, scoreValue } from '../bots/tree.ts';
import { savedField } from '../bots/field.ts';
import { speak } from '../board/logWords.ts';
import { applyAndSettle, COMPUTER_SEAT, PLAYER_SEAT, startMatch } from '../game/host.ts';
import { SANDPIECE_VERSION, type GameRecord } from './record.ts';

export type ReviewDepth = 'quick' | 'deep';
export type Mark = 'best' | 'close' | 'costly';

/**
 * How far below the best move's value, from 0 (a loss) to 1 (a win), the
 * move made may score and still be Close; further is Costly. Set on the
 * fixture games in the README's Replay review section.
 */
export const COSTLY_GAP: Record<ReviewDepth, number> = { quick: 0.05, deep: 0.05 };

/** The search budget for one decision: Hard's for quick, Pro's for deep, as the board's bots search. */
export const REVIEW_BUDGETS: Record<ReviewDepth, BotBudget> = { quick: DEFAULT_BUDGETS.hard, deep: DEFAULT_BUDGETS.pro };

export interface ReviewedMove {
  /** The command's place in the record: the decision is shown at step `move`, the move made at step `move` + 1. */
  move: number;
  /** Null when the search weighed nothing: see unweighed. */
  mark: Mark | null;
  /** Why a move has no mark: nothing to search, as at the redraw in a quick review, or no guess finished in the budget. */
  unweighed?: 'nothing' | 'budget';
  /** The rule of sense.ts the move broke, if any. */
  rule?: SenseRule;
  /** The move made's value and the best move's, from 0 (a loss) to 1 (a win). */
  played?: number;
  best?: number;
  /** The move made, in the board's words. */
  playedText: string;
  /** The best move the search found, when it is another play. */
  betterText?: string;
}

export interface Review {
  depth: ReviewDepth;
  /** The Sandpiece build that reviewed it. */
  version: string;
  /** Decisions to review: the player's moves made with more than one to choose from. */
  total: number;
  /** The decisions reviewed so far, in the record's order. */
  moves: ReviewedMove[];
}

/** One decision to review: the request the player's seat would have sent then, and the move made. */
export interface ReviewPoint {
  move: number;
  /** A pro request for the player's seat with the move made kept; quick asks it with Hard's budget. */
  request: BotRequest;
  played: BotDecision;
  rule: SenseRule | null;
  playedText: string;
  /** A decision at this point in the board's words. */
  words: (decision: BotDecision) => string;
}

export function reviewDone(review: Review): boolean {
  return review.moves.length >= review.total;
}

/** A decision is flagged when it was Costly or broke a rule. */
export function flagged(move: ReviewedMove): boolean {
  return move.mark === 'costly' || !!move.rule;
}

export function reviewSummary(review: Review): Record<Mark, number> {
  const counts: Record<Mark, number> = { best: 0, close: 0, costly: 0 };
  for (const m of review.moves) if (m.mark) counts[m.mark]++;
  return counts;
}

const RULE_WORDS: Record<SenseRule, string> = {
  'attack-into-stronger': 'You attacked into a card with more power, so the attack could not land.',
  'counter-on-failing-attack': 'You used a counter on an attack that already failed.',
  'block-on-failing-attack': 'You blocked an attack that already failed.',
  'trigger-skipped': 'You skipped a [Trigger].',
  'turn-end-with-play': 'You ended the turn while a card could still be played.',
  'block-declined': 'You let an attack through that a [Blocker] could have taken.',
};

/** The sentence naming a rule check a move broke. */
export function ruleSentence(rule: SenseRule): string {
  return RULE_WORDS[rule];
}

/** The one plain sentence a reviewed move is shown with. */
export function reviewSentence(move: ReviewedMove): string {
  if (move.rule) return RULE_WORDS[move.rule];
  if (move.mark === null) {
    return move.unweighed === 'budget' ? 'The search ran out of time before it finished weighing this move.' : 'The search had nothing to weigh here.';
  }
  if (move.mark === 'best') return 'The search found no better move.';
  const gap = ((move.best ?? 0) - (move.played ?? 0)).toFixed(2);
  return move.mark === 'close'
    ? `The search scored the better move only ${gap} higher, on a scale from 0 for a loss to 1 for a win.`
    : `The search scored the better move ${gap} higher, on a scale from 0 for a loss to 1 for a win.`;
}

function words(match: Match, moves: readonly Move[]): (decision: BotDecision) => string {
  const view = playerView(match, PLAYER_SEAT);
  const names = { me: view.players[PLAYER_SEAT].playerName, them: view.players[COMPUTER_SEAT].playerName, opponent: 'The computer' };
  const cards = Object.values(view.players).flatMap((p) => [p.leader, p.stage, ...p.characters, ...p.hand]);
  const name = (id: string) => {
    const card = cards.find((c) => c?.instanceId === id);
    return card ? (card.zone === 'leader' ? `${card.name} (Leader)` : (card.name ?? 'a card')) : 'a card';
  };
  // A prompt's answer: its question less the full stop, then the cards picked by name.
  const answer = (label: string, command: Extract<GameCommand, { type: 'resolvePrompt' }>, spec: Move['choice']) => {
    const question = speak(label, names).replace(/\.$/, '');
    if (!command.selectedIds) return null;
    const picked = command.selectedIds.filter((id) => id !== 'skip').map((id) => spec?.options.find((o) => o.id === id)?.label ?? name(id));
    const onto = command.counterTargetId ? ` on ${name(command.counterTargetId)}` : '';
    return `${question}: ${picked.length ? picked.join(', ') : 'none'}${onto}`;
  };
  return (decision) => {
    const move = 'moveId' in decision ? moves.find((m) => m.id === decision.moveId) : undefined;
    const command = move?.command ?? decisionCommand(decision, moves);
    if (command.type === 'declareAttack') {
      const target = cards.find((card) => card?.instanceId === command.targetId);
      return `${name(command.attackerId)}: Attack ${target?.zone === 'leader' ? 'the Leader' : name(command.targetId)}`;
    }
    if (command.type === 'resolvePrompt') {
      const spec = moves.find((m) => m.choice?.promptId === command.promptId)?.choice;
      const picked = answer(spec?.label ?? move?.label.replace(/: [^:]*$/, '') ?? '', command, spec);
      if (picked) return picked;
    }
    if (!move) return speak(command.type, names);
    // One card played into any open slot is one play (mergeSuggestions).
    return speak(command.type === 'playCard' ? move.label.replace(/ in slot \d+$/, '') : move.label, names).replace('.: ', ': ');
  };
}

/**
 * Every decision of the record's player to review, the game played again as
 * the live game played it. Stops at a move this version refuses.
 */
export function reviewPoints(record: GameRecord): ReviewPoint[] {
  let match = startMatch(record.settings, record.decks);
  const memory = new BotMemory();
  const points: ReviewPoint[] = [];
  for (const [i, command] of record.commands.entries()) {
    if (command.seat === PLAYER_SEAT) {
      // As the live game does, the player answers only once the computer has no move to make.
      const toMove = seatsToMove(match);
      if (toMove.includes(PLAYER_SEAT) && !toMove.includes(COMPUTER_SEAT)) {
        const request = botRequest(match, PLAYER_SEAT, 'pro', `review:${record.settings.seed}:${i}`, { memory });
        if (request.moves.length > 1) points.push(point(match, i, request, command));
      }
      memory.record(match, command);
    }
    const next = applyAndSettle(match, command);
    if (next.refused) break;
    match = next.match;
    memory.revealed(match, PLAYER_SEAT);
  }
  return points;
}

function point(match: Match, move: number, request: BotRequest, command: GameCommand): ReviewPoint {
  const listed = request.moves.find((m) => m.id === moveId(command));
  const played: BotDecision = listed ? { moveId: listed.id } : { command: command as Extract<GameCommand, { type: 'resolvePrompt' }> };
  // The rules read only powers the seat can see, which any guess fills alike.
  const guess = fillHidden(request.view, `${request.seed}:rules`);
  const rule = ruleMiss(guess, PLAYER_SEAT, request.moves, command);
  const say = words(match, request.moves);
  return { move, request: { ...request, keep: played }, played, rule, playedText: say(played), words: say };
}

/** The request a point asks of the bot workers at a depth. */
export function reviewRequest(point: ReviewPoint, depth: ReviewDepth, budget = REVIEW_BUDGETS[depth]): BotRequest {
  return { ...point.request, level: depth === 'quick' ? 'hard' : 'pro', budget };
}

/** Marks the move made from each candidate's value, best ranked first in `order`. */
function mark(point: ReviewPoint, depth: ReviewDepth, candidates: readonly BotDecision[], values: readonly (number | null)[], order: readonly number[]): ReviewedMove {
  const base = { move: point.move, playedText: point.playedText, ...(point.rule ? { rule: point.rule } : {}) };
  const moves = point.request.moves;
  const key = (d: BotDecision) => playKey(d, moves);
  const playedKey = key(point.played);
  // One card played into another slot is the same play, so the play's best slot stands for it.
  const valueOf = (k: string) => {
    let best: number | null = null;
    candidates.forEach((d, c) => {
      const v = values[c];
      if (v !== null && v !== undefined && key(d) === k && (best === null || v > best)) best = v;
    });
    return best;
  };
  const top = order.find((c) => values[c] !== null && values[c] !== undefined);
  const played = valueOf(playedKey);
  if (top === undefined || played === null) return { ...base, mark: null, unweighed: candidates.length > 1 ? 'budget' : 'nothing' };
  const topKey = key(candidates[top]!);
  const best = valueOf(topKey)!;
  if (topKey === playedKey || played >= best) return { ...base, mark: 'best', played, best: Math.max(best, played) };
  return {
    ...base,
    mark: best - played > COSTLY_GAP[depth] ? 'costly' : 'close',
    played,
    best,
    betterText: point.words(candidates[top]!),
  };
}

/** A quick review's mark from Hard's weighing of the point. */
export function judgeWeighed(point: ReviewPoint, weighed: WeighedMoves | null): ReviewedMove {
  if (!weighed) return mark(point, 'quick', [], [], []);
  const values = weighed.scores.map((s) => (s === null ? null : scoreValue(s)));
  // Best first; on a tie the earlier candidate, the styles' picks first.
  const order = values.map((_, c) => c).sort((a, b) => (values[b] ?? -1) - (values[a] ?? -1) || a - b);
  return mark(point, 'quick', weighed.candidates, values, order);
}

/** A deep review's mark from every part of Pro's search of the point. */
export function judgeTree(point: ReviewPoint, parts: readonly SuggestPart[]): ReviewedMove {
  const trees = parts.flatMap((p) => (p.tree ? [p.tree] : []));
  if (trees.length === 0 || trees.length < parts.length) return mark(point, 'deep', [], [], []);
  const { candidates, totals } = rootTotals(trees);
  const values = totals.map((t) => (t.visits ? meanValue(t) : t.priors ? priorValue(t) : null));
  return mark(point, 'deep', candidates, values, rankRoots(totals));
}

/** A new review of a record with nothing reviewed yet. */
export function newReview(depth: ReviewDepth, total: number): Review {
  return { depth, version: SANDPIECE_VERSION, total, moves: [] };
}

/** The review with one more decision, kept in the record's order. */
export function withMove(review: Review, move: ReviewedMove): Review {
  const moves = [...review.moves.filter((m) => m.move !== move.move), move].sort((a, b) => a.move - b.move);
  return { ...review, moves };
}

/**
 * A whole review in this thread, for tests and scripts: each point asked in
 * turn at the budget given, Pro's search unsplit.
 */
export function reviewInThread(record: GameRecord, depth: ReviewDepth, budget: BotBudget, only: (point: ReviewPoint) => boolean = () => true): Review {
  const points = reviewPoints(record);
  let review = newReview(depth, points.length);
  for (const p of points) {
    if (!only(p)) continue;
    const request = reviewRequest(p, depth, budget);
    if (depth === 'quick') {
      const guide = { field: savedField(), ...(request.revealed ? { revealed: request.revealed } : {}) };
      review = withMove(review, judgeWeighed(p, weighMoves(request.view, request.moves, request.seed, budget, p.played, guide)));
    } else {
      review = withMove(review, judgeTree(p, [suggest(request)]));
    }
  }
  return review;
}


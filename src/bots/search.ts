// The hard and pro bots: each weighs the moves it could make now by playing
// the game forward in several guesses at the hidden cards (sample.ts), and
// scoring where each line leaves it.
//
// A line is a move now and then a way of playing on: one of the engine's two
// styles, or a style that sometimes strays to a random legal move. The other
// player answers with the engine's balanced style, using the hand the guess
// gave them. Hard plays each line to the end of its own turn; pro plays on
// through the other player's next turn as well, so it sees the attack coming
// back at it.
//
// Every guess is weighed the same, and a move's worth is its best line's
// average score across the guesses. A line that wins in every guess is taken
// at once. The chosen line's later moves in the first guess become the plan
// (plan.ts) the bot follows until the game leaves it. No search like this is provably best while cards are hidden: the
// guesses are samples of what the other player might hold, and the other
// player is assumed to answer as the balanced style would.
import { createRandomAPI } from '@tcg/engine-core';
import { applyCommand, type EngineCommand, type MatchState, type OnePieceBotAgent } from '@tcg/op-engine';
import { otherSeat, type Move, type Seat } from '../engine/adapter.ts';
import type { SeatView } from '../engine/seat-view.ts';
import { evaluate, WIN_SCORE } from './evaluate.ts';
import {
  AGGRESSIVE,
  BALANCED,
  decisionCommand,
  pendingPrompt,
  randomCommand,
  skippedEffect,
  styleCommand,
  toDecision,
  withheldEffects,
} from './policy.ts';
import type { BotBudget, BotDecision } from './protocol.ts';
import { publicSignature, type PlanStep } from './plan.ts';
import { fillHidden, type GuessGuide } from './sample.ts';

export interface SearchProfile {
  /** Guesses at the hidden cards each move is weighed across. */
  samples: number;
  /** Moves weighed at one decision; the styles' own picks always among them. */
  candidates: number;
  /** Where a line stops and is scored. */
  horizon: 'own-turn' | 'reply-turn';
}

export const HARD: SearchProfile = { samples: 4, candidates: 8, horizon: 'own-turn' };
export const PRO: SearchProfile = { samples: 12, candidates: 16, horizon: 'reply-turn' };

// A safety stop for a line that never reaches its horizon, such as an effect
// the engine keeps asking about: it is scored where it stands.
const MAX_LINE_COMMANDS = 120;
// How often a straying line takes a random legal move instead of its style's.
const STRAY = 0.3;

interface Line {
  agent: OnePieceBotAgent;
  stray: number;
}
const LINES: Line[] = [
  { agent: BALANCED, stray: 0 },
  { agent: AGGRESSIVE, stray: 0 },
  { agent: BALANCED, stray: STRAY },
  { agent: AGGRESSIVE, stray: STRAY },
  { agent: BALANCED, stray: STRAY },
  { agent: AGGRESSIVE, stray: STRAY },
];

export interface SearchResult {
  decision: BotDecision;
  steps: number;
  samples: number;
  lines: number;
  sureWin: boolean;
  /** The rest of the chosen line, for the next decisions this turn. */
  plan: PlanStep[];
  followedPlan: boolean;
}

class Budget {
  steps = 0;
  private readonly deadline: number;
  private readonly limit: BotBudget;
  constructor(limit: BotBudget) {
    this.limit = limit;
    this.deadline = performance.now() + limit.ms;
  }
  spend(): boolean {
    if (this.steps >= this.limit.steps || performance.now() >= this.deadline) return false;
    this.steps++;
    return true;
  }
}

export function searchTurn(
  view: SeatView,
  moves: readonly Move[],
  seed: string,
  limit: BotBudget,
  profile: SearchProfile,
  opponentDeckList?: readonly string[],
  plan: readonly PlanStep[] = [],
  guide: GuessGuide = {},
): SearchResult {
  const seat = view.seat;
  const planned = plan[0] && plan[0].signature === publicSignature(view.state, seat) ? toDecision(plan[0].command, moves) : null;
  if (planned) {
    return { decision: planned, steps: 0, samples: 0, lines: 0, sureWin: false, plan: plan.slice(1), followedPlan: true };
  }
  const samples: MatchState[] = [];
  const sample = (i: number) => (samples[i] ??= fillHidden(view, `${seed}:${i}`, opponentDeckList, guide));
  const first = sample(0);
  const withheld = withheldEffects(first, seat, moves);
  const balancedPick = toDecision(styleCommand(first, seat, BALANCED, withheld), moves) ?? { moveId: moves[0]!.id };
  const result = (decision: BotDecision, extra: Partial<SearchResult> = {}): SearchResult => ({
    decision,
    steps: 0,
    samples: samples.length,
    lines: 0,
    sureWin: false,
    plan: [],
    followedPlan: false,
    ...extra,
  });
  // Only the seat's own turn is searched; answering the other player's
  // attacks follows the balanced style.
  if (moves.length === 1 || first.status !== 'active' || first.activeSeat !== seat) return result(balancedPick);

  const candidates = pickCandidates(first, seat, moves, balancedPick, profile.candidates, withheld);
  if (candidates.length === 1) return result(candidates[0]!);

  const budget = new Budget(limit);
  let lines = 0;
  // The best (line, candidate) so far by average score. A line in progress
  // when the budget runs out still counts the guesses it finished for every
  // candidate, so all candidates are always compared on the same guesses.
  let best: Best | null = null;
  // The moves each line went on to make after each candidate, in the first guess.
  const records: PlanStep[][][] = LINES.map(() => candidates.map(() => []));
  const planFor = (l: number, c: number) => records[l]![c]!;
  search: for (const [l, line] of LINES.entries()) {
    const totals = candidates.map(() => ({ sum: 0, wins: 0 }));
    let guesses = 0;
    for (let s = 0; s < profile.samples; s++) {
      const scores: { score: number; win: boolean }[] = [];
      for (const [c, candidate] of candidates.entries()) {
        const random = createRandomAPI(`${seed}:line:${l}:${s}:${c}`);
        const played = playLine(
          sample(s),
          seat,
          decisionCommand(candidate, moves),
          line,
          profile.horizon,
          () => random.random(),
          budget,
          s === 0 ? planFor(l, c) : null,
          withheld,
        );
        if (played === 'out-of-budget') {
          best = better(best, totals, guesses, l);
          break search;
        }
        scores.push(played);
      }
      scores.forEach(({ score, win }, c) => {
        totals[c]!.sum += score;
        if (win) totals[c]!.wins++;
      });
      guesses++;
      lines += scores.length;
    }
    const sure = totals.findIndex((t) => t.wins === profile.samples);
    if (sure >= 0) {
      return result(candidates[sure]!, { steps: budget.steps, lines, sureWin: true, plan: planFor(l, sure) });
    }
    best = better(best, totals, guesses, l);
  }
  if (!best) return result(balancedPick, { steps: budget.steps, lines });
  return result(candidates[best.candidate]!, { steps: budget.steps, lines, plan: planFor(best.line, best.candidate) });
}

interface Best {
  candidate: number;
  line: number;
  mean: number;
}

function better(best: Best | null, totals: readonly { sum: number }[], guesses: number, line: number): Best | null {
  if (guesses === 0) return best;
  for (const [candidate, total] of totals.entries()) {
    const mean = total.sum / guesses;
    if (!best || mean > best.mean) best = { candidate, line, mean };
  }
  return best;
}

/**
 * The moves worth weighing: the styles' picks, ending the turn, every attack,
 * every other kind of move, then DON!! to the Leader and to each Character.
 */
function pickCandidates(
  state: MatchState,
  seat: Seat,
  moves: readonly Move[],
  balancedPick: BotDecision,
  limit: number,
  withheld: ReadonlySet<string>,
): BotDecision[] {
  const picked: BotDecision[] = [];
  const key = (d: BotDecision) => ('moveId' in d ? d.moveId : JSON.stringify(d.command));
  const seen = new Set<string>();
  const add = (d: BotDecision | null) => {
    if (!d || seen.has(key(d)) || picked.length >= limit) return;
    seen.add(key(d));
    picked.push(d);
  };
  add(balancedPick);
  add(toDecision(styleCommand(state, seat, AGGRESSIVE, withheld), moves));
  const byType = (type: EngineCommand['type']) => moves.filter((m) => m.command.type === type);
  for (const m of byType('endTurn')) add({ moveId: m.id });
  for (const m of byType('declareAttack')) add({ moveId: m.id });
  for (const m of [...byType('playCard'), ...byType('activateEffect'), ...byType('resolvePrompt')]) add({ moveId: m.id });
  const leaderId = state.players[seat].leaderInstanceId;
  const attaches = byType('attachDon');
  const toLeader = (m: Move) => m.command.type === 'attachDon' && m.command.targetId === leaderId;
  for (const m of [...attaches.filter(toLeader), ...attaches.filter((m) => !toLeader(m))]) add({ moveId: m.id });
  return picked;
}

/** Plays a move and the game on to the horizon in one guess, and scores where it ends. */
function playLine(
  start: MatchState,
  seat: Seat,
  first: EngineCommand,
  line: Line,
  horizon: SearchProfile['horizon'],
  random: () => number,
  budget: Budget,
  record: PlanStep[] | null,
  withheld: ReadonlySet<string>,
): { score: number; win: boolean } | 'out-of-budget' {
  if (!budget.spend()) return 'out-of-budget';
  const opened = applyCommand(start, first);
  // A move the page offered can still fail in a guess whose hidden cards
  // change what it does; such a line scores as a loss in that guess.
  if (!opened.accepted) return { score: -WIN_SCORE, win: false };
  // Effects each seat skipped this turn in the line, which its style is not
  // offered again.
  let turn = start.turnNumber;
  const skipped = { [seat]: new Set(withheld), [otherSeat(seat)]: new Set<string>() } as Record<Seat, Set<string>>;
  const noteSkip = (before: MatchState, command: EngineCommand) => {
    if (before.turnNumber !== turn) {
      turn = before.turnNumber;
      skipped.south.clear();
      skipped.north.clear();
    }
    const source = skippedEffect(before, command);
    if (source && command.seat !== 'judge') skipped[command.seat as Seat].add(source);
  };
  noteSkip(start, first);
  let state = opened.state;
  const other = otherSeat(seat);
  let replyStarted = false;
  const atHorizon = () => {
    if (state.status === 'finished') return true;
    if (horizon === 'own-turn') return state.activeSeat !== seat;
    if (state.activeSeat === other) replyStarted = true;
    return replyStarted && state.activeSeat === seat;
  };
  for (let step = 0; step < MAX_LINE_COMMANDS && !atHorizon(); step++) {
    if (!budget.spend()) return 'out-of-budget';
    const prompt = pendingPrompt(state);
    const actor = prompt ? prompt.seat : state.activeSeat;
    let command: EngineCommand;
    if (actor === 'judge') {
      command = { type: 'judgeResolvePrompt', seat: 'judge', promptId: prompt!.id, note: 'Settled in a simulation.' };
    } else if (actor === seat) {
      command =
        (line.stray > 0 && random() < line.stray ? randomCommand(state, seat, random, skipped[seat]) : null) ??
        styleCommand(state, seat, line.agent, skipped[seat]);
    } else {
      command = styleCommand(state, actor, BALANCED, skipped[actor]);
    }
    let next = applyCommand(state, command);
    if (!next.accepted && actor !== 'judge') {
      // A pick the engine refuses: fall back to the balanced style's answer,
      // or to ending the turn.
      command = prompt ? styleCommand(state, actor, BALANCED, skipped[actor]) : { type: 'endTurn', seat: actor };
      next = applyCommand(state, command);
    }
    if (!next.accepted) break;
    noteSkip(state, command);
    if (record && actor === seat && state.activeSeat === seat) {
      record.push({ signature: publicSignature(state, seat), command });
    }
    state = next.state;
  }
  return { score: evaluate(state, seat), win: state.status === 'finished' && state.winner === seat };
}

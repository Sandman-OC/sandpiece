// The hard bot's search, and pro's as it was before its tree (tree.ts),
// kept as the pro-sampling level for the Arena to measure pro against: each
// weighs the moves it could make now by playing the game forward in several
// guesses at the hidden cards (sample.ts), and scoring where each line leaves
// it.
//
// A line is a move now and then a way of playing on: one of the engine's two
// styles, or a style that sometimes strays to a random legal move. The other
// player answers with the engine's balanced style, using the hand the guess
// gave them. Hard plays each line to the end of its own turn; pro-sampling
// plays on through the other player's next turn as well, so it sees the
// attack coming back at it.
//
// Every guess is weighed the same, and a move's worth is its best line's
// average score across the guesses. A line that wins in every guess is taken
// over any other; a search holding every guess stops there, while a split
// search finds it when its shares are merged. The chosen line's later moves
// in the first guess become the plan (plan.ts) the bot follows until the game
// leaves it.
//
// Both levels go line by line, and within a line guess by guess, playing
// every candidate in each guess. Hard plays each candidate straight to its
// horizon. Pro-sampling's search is anytime: in each guess it plays every
// candidate to the end of its own turn before playing any on through the
// reply, so a budget cut short still leaves the candidates compared on what
// it finished, falling back to their own-turn scores. Its guesses can be
// split into shares (searchShare) and what they found merged (mergeParts),
// though only pro's tree search is split across the page's workers.
//
// No search like this is provably best while cards are hidden: the guesses
// are samples of what the other player might hold, and the other player is
// assumed to answer as the balanced style would.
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
  styleCommand,
  toDecision,
  TurnSkips,
  withheldEffects,
} from './policy.ts';
import { PRO_GUESSES, type BotBudget, type BotDecision } from './protocol.ts';
import { publicSignature, type PlanStep } from './plan.ts';
import { fillHidden, type GuessGuide } from './sample.ts';

export interface SearchProfile {
  /** Guesses at the hidden cards each move is weighed across. */
  samples: number;
  /** Moves weighed at one decision; the styles' own picks always among them. */
  candidates: number;
  /** Where a line stops and is scored. */
  horizon: 'own-turn' | 'reply-turn';
  /**
   * Weighs every candidate in one guess before the next guess, and scores
   * each line at the end of the seat's own turn before playing the reply, so
   * a search cut short still compares the candidates on what it finished.
   * Its guesses can be split across workers (searchShare, mergeParts).
   */
  anytime?: boolean;
}

export const HARD: SearchProfile = { samples: 4, candidates: 8, horizon: 'own-turn' };
export const PRO_SAMPLING: SearchProfile = { samples: PRO_GUESSES, candidates: 16, horizon: 'reply-turn', anytime: true };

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
  /** Lines an anytime search scored at the end of the seat's own turn. */
  ownTurnLines?: number;
  sureWin: boolean;
  /** The rest of the chosen line, for the next decisions this turn. */
  plan: PlanStep[];
  followedPlan: boolean;
}

/** One line played after every candidate in one guess, scored in candidate order as far as the search got. */
export interface Round {
  line: number;
  guess: number;
  /** Each candidate's score at the end of the seat's own turn. */
  own: LineScore[];
  /** Each candidate's score at the profile's horizon. */
  reply: LineScore[];
}

/** What an anytime search over some of the guesses found, for mergeParts. */
export interface SearchPart {
  /** The moves weighed, the same in every part of one search. */
  candidates: BotDecision[];
  rounds: Round[];
  steps: number;
  /** The moves each line made after each candidate in guess 0, from the part that holds guess 0. */
  plans?: PlanStep[][][];
}

export class Budget {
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

interface Setup {
  seat: Seat;
  moves: readonly Move[];
  seed: string;
  sample: (i: number) => MatchState;
  withheld: ReadonlySet<string>;
  balancedPick: BotDecision;
  candidates: BotDecision[];
}

const resultOf = (decision: BotDecision, extra: Partial<SearchResult> = {}): SearchResult => ({
  decision,
  steps: 0,
  samples: 1,
  lines: 0,
  sureWin: false,
  plan: [],
  followedPlan: false,
  ...extra,
});

/** The moves to weigh, or the decision when there is nothing to search. */
function setUp(
  view: SeatView,
  moves: readonly Move[],
  seed: string,
  profile: SearchProfile,
  opponentDeckList: readonly string[] | undefined,
  plan: readonly PlanStep[],
  guide: GuessGuide,
): { result: SearchResult } | { setup: Setup } {
  const seat = view.seat;
  const planned = plan[0] && plan[0].signature === publicSignature(view.state, seat) ? toDecision(plan[0].command, moves) : null;
  if (planned) {
    return { result: { ...resultOf(planned, { plan: plan.slice(1), followedPlan: true }), samples: 0 } };
  }
  const samples: MatchState[] = [];
  const sample = (i: number) => (samples[i] ??= fillHidden(view, `${seed}:${i}`, opponentDeckList, guide));
  const first = sample(0);
  const withheld = withheldEffects(first, seat, moves);
  const balancedPick = toDecision(styleCommand(first, seat, BALANCED, withheld), moves) ?? { moveId: moves[0]!.id };
  // Only the seat's own turn is searched; answering the other player's
  // attacks follows the balanced style.
  if (moves.length === 1 || first.status !== 'active' || first.activeSeat !== seat) return { result: resultOf(balancedPick) };
  const candidates = pickCandidates(first, seat, moves, balancedPick, profile.candidates, withheld);
  if (candidates.length === 1) return { result: resultOf(candidates[0]!) };
  return { setup: { seat, moves, seed, sample, withheld, balancedPick, candidates } };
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
  const ready = setUp(view, moves, seed, profile, opponentDeckList, plan, guide);
  if ('result' in ready) return ready.result;
  if (!profile.anytime) return searchByLine(ready.setup, limit, profile);
  const guesses = Array.from({ length: profile.samples }, (_, i) => i);
  return mergeParts([searchGuesses(ready.setup, guesses, new Budget(limit), profile)], profile);
}

/**
 * An anytime search over some of the guesses, as one worker of several runs
 * it: the same view, moves and seed in every part, so every part weighs the
 * same candidates and deals the same guess from the same seed. A part gets
 * its guesses' share of the step budget.
 */
export function searchShare(
  view: SeatView,
  moves: readonly Move[],
  seed: string,
  limit: BotBudget,
  profile: SearchProfile,
  opponentDeckList: readonly string[] | undefined,
  plan: readonly PlanStep[],
  guesses: readonly number[],
  guide: GuessGuide = {},
): SearchResult | SearchPart {
  const ready = setUp(view, moves, seed, profile, opponentDeckList, plan, guide);
  if ('result' in ready) return ready.result;
  const steps = Math.floor((limit.steps * guesses.length) / profile.samples);
  return searchGuesses(ready.setup, guesses, new Budget({ ms: limit.ms, steps }), profile);
}

/** Every weighed move's worth at one decision, as a replay review reads it. */
export interface WeighedMoves {
  candidates: BotDecision[];
  /**
   * Each candidate's best line's average score in evaluate's units, over the
   * guesses every candidate finished in that line; null when none finished.
   */
  scores: (number | null)[];
  steps: number;
}

/**
 * Hard's search of one decision, kept whole for a replay review rather than
 * turned into one choice: the same guesses, candidates and lines, with keep
 * always weighed among them. It weighs a prompt in the other player's turn
 * too, which Hard leaves to the balanced style, playing each line to the end
 * of that turn. Null when there is nothing to weigh: one move, or the redraw.
 */
export function weighMoves(
  view: SeatView,
  moves: readonly Move[],
  seed: string,
  limit: BotBudget,
  keep: BotDecision,
  guide: GuessGuide = {},
): WeighedMoves | null {
  const seat = view.seat;
  const samples: MatchState[] = [];
  const sample = (i: number) => (samples[i] ??= fillHidden(view, `${seed}:${i}`, undefined, guide));
  const first = sample(0);
  if (moves.length < 2 || first.status !== 'active') return null;
  const withheld = withheldEffects(first, seat, moves);
  const balancedPick = toDecision(styleCommand(first, seat, BALANCED, withheld), moves) ?? { moveId: moves[0]!.id };
  const candidates = pickCandidates(first, seat, moves, balancedPick, HARD.candidates, withheld);
  const key = (d: BotDecision) => ('moveId' in d ? d.moveId : JSON.stringify(d.command));
  if (!candidates.some((d) => key(d) === key(keep))) candidates.push(keep);
  if (candidates.length < 2) return null;
  const horizon: SearchProfile['horizon'] = first.activeSeat === seat ? 'own-turn' : 'reply-turn';
  const budget = new Budget(limit);
  const scores: (number | null)[] = candidates.map(() => null);
  search: for (const [l, line] of LINES.entries()) {
    const totals = candidates.map(() => 0);
    let guesses = 0;
    for (let s = 0; s < HARD.samples; s++) {
      const round: number[] = [];
      for (const [c, candidate] of candidates.entries()) {
        const random = createRandomAPI(`${seed}:line:${l}:${s}:${c}`);
        const played = playLine(sample(s), seat, decisionCommand(candidate, moves), line, horizon, () => random.random(), budget, null, withheld);
        if (played === 'out-of-budget') break;
        round.push(played.score);
      }
      if (round.length < candidates.length) {
        keepBest(scores, totals, guesses);
        break search;
      }
      round.forEach((score, c) => (totals[c]! += score));
      guesses++;
    }
    keepBest(scores, totals, guesses);
  }
  return { candidates, scores, steps: budget.steps };
}

function keepBest(scores: (number | null)[], totals: readonly number[], guesses: number) {
  if (guesses === 0) return;
  totals.forEach((total, c) => {
    const mean = total / guesses;
    if (scores[c] === null || mean > scores[c]!) scores[c] = mean;
  });
}

/** Hard's search: each line across every guess before the next line. */
function searchByLine(setup: Setup, limit: BotBudget, profile: SearchProfile): SearchResult {
  const { seat, moves, seed, sample, withheld, balancedPick, candidates } = setup;
  const budget = new Budget(limit);
  let lines = 0;
  let dealt = 1;
  // The best (line, candidate) so far by average score. A line in progress
  // when the budget runs out still counts the guesses it finished for every
  // candidate, so all candidates are always compared on the same guesses.
  let best: Best | null = null;
  // The moves each line went on to make after each candidate, in the first guess.
  const records: PlanStep[][][] = LINES.map(() => candidates.map(() => []));
  const planFor = (l: number, c: number) => records[l]![c]!;
  const result = (decision: BotDecision, extra: Partial<SearchResult>) => resultOf(decision, { samples: dealt, ...extra });
  search: for (const [l, line] of LINES.entries()) {
    const totals = candidates.map(() => ({ sum: 0, wins: 0 }));
    let guesses = 0;
    for (let s = 0; s < profile.samples; s++) {
      const scores: LineScore[] = [];
      for (const [c, candidate] of candidates.entries()) {
        const random = createRandomAPI(`${seed}:line:${l}:${s}:${c}`);
        dealt = Math.max(dealt, s + 1);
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
 * Pro's search over the given guesses: for each line, guess by guess, every
 * candidate is played to the end of the seat's own turn and scored, and then
 * each is played on through the reply and scored again. A search holding
 * all of Pro's guesses stops early when a candidate's line wins in every one.
 */
function searchGuesses(setup: Setup, guesses: readonly number[], budget: Budget, profile: SearchProfile): SearchPart {
  const { seat, moves, seed, sample, withheld, candidates } = setup;
  const holdsFirst = guesses.includes(0);
  const plans: PlanStep[][][] = LINES.map(() => candidates.map(() => []));
  const rounds: Round[] = [];
  const part = (): SearchPart => ({ candidates, rounds, steps: budget.steps, ...(holdsFirst ? { plans } : {}) });
  for (const [l, line] of LINES.entries()) {
    for (const s of guesses) {
      const round: Round = { line: l, guess: s, own: [], reply: [] };
      rounds.push(round);
      const runs: (LineRun | null)[] = [];
      for (const [c, candidate] of candidates.entries()) {
        const random = createRandomAPI(`${seed}:line:${l}:${s}:${c}`);
        const record = s === 0 ? plans[l]![c]! : null;
        const run = LineRun.open(sample(s), seat, decisionCommand(candidate, moves), line, () => random.random(), budget, record, withheld);
        if (run === 'out-of-budget') return part();
        if (!(run instanceof LineRun)) {
          round.own.push(run);
          runs.push(null);
          continue;
        }
        const own = run.playTo('own-turn');
        if (own === 'out-of-budget') return part();
        round.own.push(own);
        runs.push(run);
      }
      for (const [c, run] of runs.entries()) {
        const reply = run && profile.horizon === 'reply-turn' ? run.playTo('reply-turn') : round.own[c]!;
        if (reply === 'out-of-budget') return part();
        round.reply.push(reply);
      }
    }
    // Only a search holding every guess stops at a sure win: a share that
    // stopped alone would leave the later lines compared without its guesses,
    // and the merge waits for every share anyway.
    const lineRounds = rounds.filter((r) => r.line === l);
    if (guesses.length === profile.samples && candidates.some((_, c) => lineRounds.every((r) => r.reply[c]!.win))) return part();
  }
  return part();
}

/**
 * The choice from every part of one anytime search. A candidate wins for
 * sure when its line wins at the horizon in every guess. Otherwise the best
 * (line, candidate) by average score over that line's guesses that every
 * candidate finished: at the horizon when any line finished a guess there,
 * else at the end of the seat's own turn, else in the one guess that scored
 * the most candidates.
 */
export function mergeParts(parts: readonly SearchPart[], profile: SearchProfile): SearchResult {
  const candidates = parts[0]!.candidates;
  const count = candidates.length;
  const rounds = parts.flatMap((p) => p.rounds).sort((a, b) => a.line - b.line || a.guess - b.guess);
  const plans = parts.find((p) => p.plans)?.plans;
  const steps = parts.reduce((n, p) => n + p.steps, 0);
  const lines = rounds.reduce((n, r) => n + r.reply.length, 0);
  const ownTurnLines = rounds.reduce((n, r) => n + r.own.length, 0);
  const samples = Math.max(1, new Set(rounds.filter((r) => r.own.length > 0).map((r) => r.guess)).size);
  const result = (pick: { line: number; candidate: number } | null, sureWin = false) =>
    resultOf(candidates[pick?.candidate ?? 0]!, {
      steps,
      samples,
      lines,
      ownTurnLines,
      sureWin,
      plan: pick ? (plans?.[pick.line]?.[pick.candidate] ?? []) : [],
    });
  for (const [line] of LINES.entries()) {
    const done = rounds.filter((r) => r.line === line && r.reply.length === count);
    if (done.length < profile.samples) continue;
    const candidate = candidates.findIndex((_, c) => done.every((r) => r.reply[c]!.win));
    if (candidate >= 0) return result({ line, candidate }, true);
  }
  return result(bestMean(rounds, 'reply', count) ?? bestMean(rounds, 'own', count) ?? bestInOneGuess(rounds));
}

function bestMean(rounds: readonly Round[], level: 'own' | 'reply', count: number): { line: number; candidate: number } | null {
  let best: Best | null = null;
  for (const [line] of LINES.entries()) {
    const done = rounds.filter((r) => r.line === line && r[level].length === count);
    if (done.length === 0) continue;
    for (let candidate = 0; candidate < count; candidate++) {
      const mean = done.reduce((n, r) => n + r[level][candidate]!.score, 0) / done.length;
      if (!best || mean > best.mean) best = { candidate, line, mean };
    }
  }
  return best;
}

// The balanced style's pick is the first candidate, so a guess that scored
// any candidate scored it, and the pick here is never worse than it in that guess.
function bestInOneGuess(rounds: readonly Round[]): { line: number; candidate: number } | null {
  let widest: Round | null = null;
  for (const r of rounds) if (r.own.length > (widest?.own.length ?? 0)) widest = r;
  if (!widest) return null;
  const own = widest.own;
  let candidate = 0;
  own.forEach((s, c) => {
    if (s.score > own[candidate]!.score) candidate = c;
  });
  return { line: widest.line, candidate };
}

/**
 * The moves worth weighing: the styles' picks, ending the turn, every attack,
 * every other kind of move, then DON!! to the Leader and to each Character.
 */
export function pickCandidates(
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
): LineScore | 'out-of-budget' {
  const run = LineRun.open(start, seat, first, line, random, budget, record, withheld);
  return run instanceof LineRun ? run.playTo(horizon) : run;
}

export interface LineScore {
  score: number;
  win: boolean;
}

/**
 * One line in one guess, played in stretches: to the end of the seat's own
 * turn, then on through the reply. Playing it to the reply in one stretch or
 * in two plays the same commands.
 */
class LineRun {
  private state: MatchState;
  private ended = false;
  private commands = 0;
  private replyStarted = false;
  private readonly skips: TurnSkips;
  private readonly seat: Seat;
  private readonly line: Line;
  private readonly random: () => number;
  private readonly budget: Budget;
  private readonly record: PlanStep[] | null;

  private constructor(
    opened: MatchState,
    start: MatchState,
    first: EngineCommand,
    seat: Seat,
    line: Line,
    random: () => number,
    budget: Budget,
    record: PlanStep[] | null,
    withheld: ReadonlySet<string>,
  ) {
    this.state = opened;
    this.seat = seat;
    this.line = line;
    this.random = random;
    this.budget = budget;
    this.record = record;
    this.skips = new TurnSkips(start.turnNumber, { [seat]: new Set(withheld), [otherSeat(seat)]: new Set<string>() } as Record<Seat, Set<string>>);
    this.skips.note(start, first, opened);
  }

  /** Plays the line's first move, or says why it could not. */
  static open(
    start: MatchState,
    seat: Seat,
    first: EngineCommand,
    line: Line,
    random: () => number,
    budget: Budget,
    record: PlanStep[] | null,
    withheld: ReadonlySet<string>,
  ): LineRun | LineScore | 'out-of-budget' {
    if (!budget.spend()) return 'out-of-budget';
    const opened = applyCommand(start, first);
    // A move the page offered can still fail in a guess whose hidden cards
    // change what it does; such a line scores as a loss in that guess.
    if (!opened.accepted) return { score: -WIN_SCORE, win: false };
    return new LineRun(opened.state, start, first, seat, line, random, budget, record, withheld);
  }

  private atHorizon(horizon: SearchProfile['horizon']): boolean {
    const state = this.state;
    if (state.status === 'finished') return true;
    if (horizon === 'own-turn') return state.activeSeat !== this.seat;
    if (state.activeSeat === otherSeat(this.seat)) this.replyStarted = true;
    return this.replyStarted && state.activeSeat === this.seat;
  }

  /** Plays on to the horizon, or as far as the line goes, and scores where it stands. */
  playTo(horizon: SearchProfile['horizon']): LineScore | 'out-of-budget' {
    const { seat, line, random } = this;
    for (; !this.ended && this.commands < MAX_LINE_COMMANDS && !this.atHorizon(horizon); this.commands++) {
      if (!this.budget.spend()) return 'out-of-budget';
      const state = this.state;
      const prompt = pendingPrompt(state);
      const actor = prompt ? prompt.seat : state.activeSeat;
      let command: EngineCommand;
      if (actor === 'judge') {
        command = { type: 'judgeResolvePrompt', seat: 'judge', promptId: prompt!.id, note: 'Settled in a simulation.' };
      } else if (actor === seat) {
        command =
          (line.stray > 0 && random() < line.stray ? randomCommand(state, seat, random, this.skips.of(seat)) : null) ??
          styleCommand(state, seat, line.agent, this.skips.of(seat));
      } else {
        command = styleCommand(state, actor, BALANCED, this.skips.of(actor));
      }
      let next = applyCommand(state, command);
      if (!next.accepted && actor !== 'judge') {
        // A pick the engine refuses: fall back to the balanced style's answer,
        // or to ending the turn.
        command = prompt ? styleCommand(state, actor, BALANCED, this.skips.of(actor)) : { type: 'endTurn', seat: actor };
        next = applyCommand(state, command);
      }
      if (!next.accepted) {
        this.ended = true;
        break;
      }
      this.skips.note(state, command, next.state);
      if (this.record && actor === seat && state.activeSeat === seat) {
        this.record.push({ signature: publicSignature(state, seat), command });
      }
      this.state = next.state;
    }
    return { score: evaluate(this.state, seat), win: this.state.status === 'finished' && this.state.winner === seat };
  }
}

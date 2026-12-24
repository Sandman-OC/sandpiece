// Pro's search: a tree over its own decisions, grown one pass at a time
// across its guesses at the hidden cards (sample.ts), from the seat view only.
//
// Each tree node is a position as Pro sees it, keyed by publicSignature
// (plan.ts), which reads a guess and the seat's own view alike, so one tree
// serves every guess: a pass deals a guess, walks the tree from the root
// choosing at each node by UCB among the moves legal in that guess, adds one
// new move to the tree, plays on with the balanced style to the horizon,
// scores where it ends and adds that value to every move it walked. The other
// player's moves between Pro's are played by the balanced style, so a node's
// children are the positions Pro could see next, one per answer it saw.
//
// Three kinds of decision are searched:
//
// - on Pro's own turn, the tree holds its moves to the end of that turn.
//   Before ending the turn a pass plays the other player's reply twice, once
//   with each of the engine's styles, and keeps the worse value, so a line
//   that loses to either style in a guess is marked down in that guess, and
//   a line that loses in more guesses sits lower. A first sweep plays every
//   root move to the end of the turn in one guess, so a search cut short still
//   compares them all;
// - on a prompt in the other player's turn (a counter, a [Blocker], a
//   [Trigger]), the tree holds Pro's answers to the end of that turn;
// - at the redraw, keeping and redrawing are each played on, by both
//   players' balanced style, until both have had two turns, in each guess.
//
// DON!! is given one card at a time, so a node can offer an attach to the
// Leader and to every Character. Those are widened progressively: a node
// visited n times offers the first floor(sqrt(n)) of them, Leader first.
//
// A root move is sure when one line through it wins in every guess: once
// passes through it have won in each of the part's guesses, its most walked
// line is played again in all 12, following that line while Pro sees what it
// foresaw and the balanced style after. A sure move is taken over any other,
// the sure-win rule the flat search had; otherwise the move walked most often,
// then the best value. The page splits the guesses across workers (proSearch with
// guesses), each growing its own tree, and mergeTree adds up their roots.
//
// The guesses are samples, the other player is assumed to answer as one of
// the engine's styles would, and a pass's balanced playout reads its guess
// whole, so no search like this is provably best while cards are hidden.
import { applyCommand, getLegalCommands, type EngineCommand, type MatchState, type OnePieceBotAgent } from '@tcg/op-engine';
import { applyMove, legalMoves, otherSeat, type Move, type Seat } from '../engine/adapter.ts';
import type { SeatView } from '../engine/seat-view.ts';
import { evaluate, PRO_WEIGHTS, WIN_SCORE, type ScoreWeights } from './evaluate.ts';
import { publicSignature, type PlanStep } from './plan.ts';
import { AGGRESSIVE, BALANCED, decisionCommand, pendingPrompt, styleCommand, TurnSkips, toDecision, withheldEffects } from './policy.ts';
import { PRO_GUESSES, type BotBudget, type BotDecision } from './protocol.ts';
import { fillHidden, type GuessGuide } from './sample.ts';
import { Budget, pickCandidates, type SearchResult } from './search.ts';
import { sensibleMoves } from './sense.ts';

export type TreeKind = 'turn' | 'defence' | 'redraw';

/** One root move as one part of a search found it. */
export interface RootStats {
  /** Passes through the move that reached the horizon. */
  visits: number;
  /** The sum of their values, each from 0 (a loss) to 1 (a win). */
  value: number;
  /** The sum of the opening sweep's values at the end of the turn, and how many there were. */
  prior: number;
  priors: number;
  /** Guesses in which a pass or the sweep through the move won, each by a line of its own. */
  wins: number[];
  /** Whether the move's line in plan won when played again in every guess. */
  sure: boolean;
  /** The tree's most walked line after the move, for the plan; for a sure move, the line that won. */
  plan: PlanStep[];
  /** The passes through the move in each of the part's guesses, in the order of its guesses, for suggestions. */
  byGuess: { visits: number; value: number }[];
}

/** What one part of a search found, for mergeTree. */
export interface TreePart {
  kind: TreeKind;
  /** The root's moves, the same in every part of one search. */
  candidates: BotDecision[];
  roots: RootStats[];
  /** The guesses the part held. */
  guesses: number[];
  /** The guesses it dealt and played. */
  dealt: number[];
  steps: number;
  nodes: number;
}

// Moves a node offers besides its DON!! attaches, the styles' picks first.
const CANDIDATES = 16;
// UCB's exploration weight, for values between 0 and 1.
const EXPLORE = 0.6;
// Scores this far apart in evaluate's units are worth about half the value
// range: a few thousand power is a Life card or a Character.
export const VALUE_SCALE = 10000;
// A pass that never reaches its horizon, such as an effect the engine keeps
// asking about, is scored where it stands.
const MAX_PASS_COMMANDS = 400;
const MAX_DEPTH = 40;
// A plan follows the tree only through moves it walked at least this often.
const PLAN_VISITS = 2;
// An answer in the other player's turn and the redraw play far shorter lines
// than a turn and its reply, and come far more often in a game (every attack
// that would hit asks for a counter), so they get this share of the budget,
// in steps and in time.
const SHORT_SEARCH_SHARE = 0.25;
// The redraw is weighed once both players have had two turns: turn 1 is the
// first player's, and turn 5 starts the first player's third.
const REDRAW_HORIZON_TURN = 5;

function valueOf(state: MatchState, seat: Seat, weights: ScoreWeights): { value: number; win: boolean } {
  if (state.status === 'finished') {
    const win = state.winner === seat;
    return { value: win ? 1 : state.winner === null ? 0.5 : 0, win };
  }
  return { value: scoreValue(evaluate(state, seat, weights)), win: false };
}

/** An evaluate score as a value from 0 (a loss) to 1 (a win), as the tree scores a pass. */
export function scoreValue(score: number): number {
  return 0.5 + 0.5 * Math.tanh(score / VALUE_SCALE);
}

interface Action {
  key: string;
  command: EngineCommand;
  attach: boolean;
}

const keyOf = (d: BotDecision) => ('moveId' in d ? d.moveId : JSON.stringify(d.command));

/**
 * The moves a node weighs, in pickCandidates' order: the styles' picks, ending
 * the turn, attacks, other moves, up to CANDIDATES of those, then every DON!!
 * attach, Leader first. The balanced pick stays first whatever it is.
 */
function order(state: MatchState, seat: Seat, moves: readonly Move[], skipped: ReadonlySet<string>): BotDecision[] {
  const balanced = toDecision(styleCommand(state, seat, BALANCED, skipped), moves) ?? { moveId: moves[0]!.id };
  const all = pickCandidates(state, seat, moves, balanced, Infinity, skipped);
  const isAttach = (d: BotDecision) => decisionCommand(d, moves).type === 'attachDon';
  const [first, ...rest] = all;
  return [first!, ...rest.filter((d) => !isAttach(d)).slice(0, CANDIDATES - 1), ...rest.filter(isAttach)];
}

/** The node's moves widened for its visits: every move but the attaches past floor(sqrt(visits)). */
export function widen<A extends { attach: boolean }>(actions: readonly A[], visits: number): A[] {
  const allowed = Math.max(1, Math.floor(Math.sqrt(visits)));
  let attaches = 0;
  return actions.filter((a, i) => {
    if (!a.attach || i === 0) return true;
    return ++attaches <= allowed;
  });
}

interface Edge {
  action: Action;
  visits: number;
  value: number;
  /** Passes in which the move was offered: UCB's count for a move legal in only some guesses. */
  offered: number;
  /** The positions Pro saw next after it, by how often. */
  children: Map<string, number>;
  /** Pro's moves in the playout of the last pass that left the tree after this move. */
  tail: PlanStep[];
}

interface Node {
  actions: Action[];
  edges: Map<string, Edge>;
  visits: number;
}

function edgeOf(node: Node, action: Action): Edge {
  let edge = node.edges.get(action.key);
  if (!edge) {
    edge = { action, visits: 0, value: 0, offered: 0, children: new Map(), tail: [] };
    node.edges.set(action.key, edge);
  }
  return edge;
}

/** The seat to act in a state with no prompt: the active one, or in setup whichever the engine lists commands for. */
function actorOf(state: MatchState): Seat | null {
  if (state.status !== 'setup') return state.activeSeat as Seat;
  const first = state.activeSeat as Seat;
  for (const seat of [first, otherSeat(first)]) {
    if (getLegalCommands(state, seat).some((d) => d.seat === seat && d.type !== 'concede')) return seat;
  }
  return null;
}

/**
 * One pass's game in one guess: Pro's moves from the tree, then the styles.
 * It keeps the effects each seat is not offered again this turn (skipped at
 * their prompt, or activated with no effect), as the flat search's lines do.
 */
class Line {
  state: MatchState;
  private commands = 0;
  private ended = false;
  private readonly startTurn: number;
  readonly skips: TurnSkips;
  readonly seat: Seat;
  /** Pro's moves in its playout while the turn the search began is still on, for the plan. */
  record: PlanStep[] | null = null;
  private readonly budget: Budget;
  private constructor(state: MatchState, seat: Seat, budget: Budget, startTurn: number, skips: TurnSkips) {
    this.state = state;
    this.seat = seat;
    this.budget = budget;
    this.startTurn = startTurn;
    this.skips = skips;
  }

  static start(state: MatchState, seat: Seat, budget: Budget, withheld: ReadonlySet<string>): Line {
    const skipped = { [seat]: new Set(withheld), [otherSeat(seat)]: new Set<string>() } as Record<Seat, Set<string>>;
    return new Line(state, seat, budget, state.turnNumber, new TurnSkips(state.turnNumber, skipped));
  }

  fork(): Line {
    const copy = new Line(this.state, this.seat, this.budget, this.startTurn, this.skips.fork());
    copy.commands = this.commands;
    copy.ended = this.ended;
    return copy;
  }

  /** Plays one of Pro's moves; a move refused in this guess is a loss in it. */
  play(command: EngineCommand): 'ok' | 'refused' | 'out-of-budget' {
    if (!this.budget.spend()) return 'out-of-budget';
    this.commands++;
    // The adapter's applyMove, as the page plays a move: a counter given to a
    // card outside the battle is a move the engine alone does not take.
    const result = applyMove({ state: this.state }, command);
    if (!result.accepted) return 'refused';
    this.skips.note(this.state, command, result.match.state);
    this.state = result.match.state;
    return 'ok';
  }

  get stuck(): boolean {
    return this.ended || this.commands >= MAX_PASS_COMMANDS;
  }

  /** Plays on until done holds or the line can go no further: Pro and the judge as the balanced style, the other player as `other`. */
  playTo(done: (state: MatchState) => boolean, other: OnePieceBotAgent): 'ok' | 'out-of-budget' {
    const seat = this.seat;
    while (!this.stuck && !done(this.state)) {
      if (!this.budget.spend()) return 'out-of-budget';
      this.commands++;
      const state = this.state;
      const prompt = pendingPrompt(state);
      const actor = prompt ? prompt.seat : actorOf(state);
      if (!actor) {
        this.ended = true;
        break;
      }
      let command: EngineCommand =
        actor === 'judge'
          ? { type: 'judgeResolvePrompt', seat: 'judge', promptId: prompt!.id, note: 'Settled in a simulation.' }
          : styleCommand(state, actor, actor === seat ? BALANCED : other, this.skips.of(actor));
      let next = applyCommand(state, command);
      if (!next.accepted && actor !== 'judge') {
        // A pick the engine refuses: the balanced style's answer, or ending the turn.
        command = prompt || state.status === 'setup' ? styleCommand(state, actor, BALANCED, this.skips.of(actor)) : { type: 'endTurn', seat: actor };
        next = applyCommand(state, command);
      }
      if (!next.accepted) {
        this.ended = true;
        break;
      }
      this.skips.note(state, command, next.state);
      if (this.record && actor === seat && state.turnNumber === this.startTurn) {
        this.record.push({ signature: publicSignature(state, seat), command });
      }
      this.state = next.state;
    }
    return 'ok';
  }
}

interface Setup {
  kind: TreeKind;
  seat: Seat;
  sample: (i: number) => MatchState;
  withheld: ReadonlySet<string>;
  candidates: BotDecision[];
  rootActions: Action[];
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

/** The decision's kind and root moves, or the decision when there is nothing to search. */
function setUp(
  view: SeatView,
  moves: readonly Move[],
  seed: string,
  opponentDeckList: readonly string[] | undefined,
  plan: readonly PlanStep[],
  guide: GuessGuide,
  picked?: (guess: number, list: readonly string[]) => void,
  kept?: BotDecision,
): { result: SearchResult } | { setup: Setup } {
  const seat = view.seat;
  const planned = plan[0] && plan[0].signature === publicSignature(view.state, seat) ? toDecision(plan[0].command, moves) : null;
  if (planned) return { result: { ...resultOf(planned, { plan: plan.slice(1), followedPlan: true }), samples: 0 } };
  const samples: MatchState[] = [];
  const sample = (i: number) =>
    (samples[i] ??= fillHidden(view, `${seed}:${i}`, opponentDeckList, picked ? { ...guide, onPick: (list) => picked(i, list) } : guide));
  // Every part of a split search reads guess 0 here, so all weigh the same moves.
  const first = sample(0);
  const withheld = withheldEffects(first, seat, moves);
  const balancedPick = toDecision(styleCommand(first, seat, BALANCED, withheld), moves) ?? { moveId: moves[0]!.id };
  if (moves.length === 1) return { result: resultOf(balancedPick) };
  const redraw = moves.find((m) => m.command.type === 'mulligan');
  const keep = moves.find((m) => m.command.type === 'keepHand');
  let kind: TreeKind;
  let candidates: BotDecision[];
  if (first.status === 'setup' && redraw && keep) {
    kind = 'redraw';
    candidates = [balancedPick, ...[keep, redraw].map((m) => ({ moveId: m.id })).filter((d) => d.moveId !== keyOf(balancedPick))];
  } else if (first.status === 'active') {
    kind = first.activeSeat === seat ? 'turn' : 'defence';
    candidates = order(first, seat, moves, withheld);
    if (kept && !candidates.some((d) => keyOf(d) === keyOf(kept))) candidates.push(kept);
  } else {
    return { result: resultOf(balancedPick) };
  }
  if (candidates.length === 1) return { result: resultOf(candidates[0]!) };
  const rootActions = candidates.map((d) => {
    const command = decisionCommand(d, moves);
    return { key: keyOf(d), command, attach: command.type === 'attachDon' };
  });
  return { setup: { kind, seat, sample, withheld, candidates, rootActions } };
}

/**
 * Pro's search of one decision over the given guesses, every guess when none
 * are given. With guesses, as one worker of several runs it, it gets their
 * share of the step budget and returns what it found for mergeTree.
 */
export function proSearch(
  view: SeatView,
  moves: readonly Move[],
  seed: string,
  limit: BotBudget,
  opponentDeckList: readonly string[] | undefined,
  plan: readonly PlanStep[],
  guide: GuessGuide = {},
  guesses: readonly number[] = Array.from({ length: PRO_GUESSES }, (_, i) => i),
  weights: ScoreWeights = PRO_WEIGHTS,
): SearchResult | TreePart {
  const ready = treeSearch(view, moves, seed, limit, opponentDeckList, plan, guide, guesses, undefined, undefined, weights);
  return 'result' in ready ? ready.result : ready.search.run();
}

/** A search one pass at a time, for a caller that stops between passes to read its messages, as suggestions do. */
export interface SteppedSearch {
  /** Yields after each pass, each move of the opening sweep and each guess of the redraw; ends when the search would. */
  steps(): Generator<void, void, void>;
  /** What the search has found so far. */
  part(): TreePart;
  run(): TreePart;
}

/**
 * proSearch's setup and search, unstarted: the decision when there is
 * nothing to search, else the search. picked hears the tournament list each
 * guess dealt the other player. keep is a move the root weighs whatever its
 * candidate limit, as a replay review weighs the player's own.
 */
export function treeSearch(
  view: SeatView,
  moves: readonly Move[],
  seed: string,
  limit: BotBudget,
  opponentDeckList: readonly string[] | undefined,
  plan: readonly PlanStep[],
  guide: GuessGuide,
  guesses: readonly number[],
  picked?: (guess: number, list: readonly string[]) => void,
  keep?: BotDecision,
  weights: ScoreWeights = PRO_WEIGHTS,
): { result: SearchResult } | { search: SteppedSearch } {
  const ready = setUp(view, moves, seed, opponentDeckList, plan, guide, picked, keep);
  if ('result' in ready) return ready;
  const share = ready.setup.kind === 'turn' ? 1 : SHORT_SEARCH_SHARE;
  const steps = Math.floor((limit.steps * share * guesses.length) / PRO_GUESSES);
  const budget = new Budget({ ms: limit.ms * share, steps });
  return { search: new Search(ready.setup, [...guesses], budget, weights) };
}

class Search {
  private readonly nodes = new Map<string, Node>();
  private readonly root: Node;
  /** Guesses in which a pass or the sweep through each root move won. */
  private readonly wins: Set<number>[];
  /** A root move's line that won in every guess, once one has. */
  private readonly sure: (PlanStep[] | null)[];
  /** The move's visits when its line was last played in every guess, -1 before. */
  private readonly checkedAt: number[];
  private readonly prior: { value: number; count: number }[];
  private readonly dealt = new Set<number>();
  /** How often each root move was tried in each of the part's guesses. */
  private readonly tried: number[][];
  /** The passes through each root move in each of the part's guesses. */
  private readonly byGuess: { visits: number; value: number }[][];
  private readonly seat: Seat;
  private readonly setup: Setup;
  private readonly guesses: number[];
  private readonly budget: Budget;
  private readonly weights: ScoreWeights;

  constructor(setup: Setup, guesses: number[], budget: Budget, weights: ScoreWeights) {
    this.setup = setup;
    this.guesses = guesses;
    this.budget = budget;
    this.weights = weights;
    this.seat = setup.seat;
    this.root = { actions: setup.rootActions, edges: new Map(), visits: 0 };
    for (const action of setup.rootActions) edgeOf(this.root, action);
    this.wins = setup.rootActions.map(() => new Set());
    this.sure = setup.rootActions.map(() => null);
    this.checkedAt = setup.rootActions.map(() => -1);
    this.prior = setup.rootActions.map(() => ({ value: 0, count: 0 }));
    this.tried = setup.rootActions.map(() => guesses.map(() => 0));
    this.byGuess = setup.rootActions.map(() => guesses.map(() => ({ visits: 0, value: 0 })));
  }

  run(): TreePart {
    for (const _ of this.steps());
    return this.part();
  }

  *steps(): Generator<void, void, void> {
    if (this.setup.kind === 'redraw') {
      yield* this.redraw();
      return;
    }
    // The sweep plays guess 0 alone, so only the share holding it sweeps;
    // the merge sums one prior per move however the guesses are split.
    if (this.setup.kind === 'turn' && this.guesses.includes(0)) yield* this.sweep();
    // A sure move was checked in every guess, not only the part's, so the
    // merge takes it whatever the other parts found and a part may stop.
    while (!this.checkSure() && this.pass()) yield;
  }

  part(): TreePart {
    const roots = this.setup.rootActions.map((action, i): RootStats => {
      const edge = this.root.edges.get(action.key)!;
      return {
        visits: edge.visits,
        value: edge.value,
        prior: this.prior[i]!.value,
        priors: this.prior[i]!.count,
        wins: [...this.wins[i]!].sort((x, y) => x - y),
        sure: this.sure[i] !== null,
        plan: this.sure[i] ?? this.planAfter(edge),
        byGuess: this.byGuess[i]!.map((g) => ({ ...g })),
      };
    });
    return {
      kind: this.setup.kind,
      candidates: this.setup.candidates,
      roots,
      guesses: this.guesses,
      dealt: [...this.dealt].sort((a, b) => a - b),
      steps: this.budget.steps,
      nodes: this.nodes.size,
    };
  }

  private line(guess: number): Line {
    this.dealt.add(guess);
    return Line.start(this.setup.sample(guess), this.seat, this.budget, this.setup.withheld);
  }

  private readonly ownTurnOver = (s: MatchState) => s.status === 'finished' || s.activeSeat !== this.seat;
  private readonly proTurnStarts = (s: MatchState) => s.status === 'finished' || (s.status === 'active' && s.activeSeat === this.seat);

  /** Where the tree's part of a pass ends: the end of Pro's turn, or of the other player's. */
  private treeOver(s: MatchState): boolean {
    return this.setup.kind === 'turn' ? this.ownTurnOver(s) : this.proTurnStarts(s);
  }

  private proToMove(s: MatchState): boolean {
    const prompt = pendingPrompt(s);
    return prompt ? prompt.seat === this.seat : s.status === 'active' && s.activeSeat === this.seat;
  }

  /** Every root move played to the end of the turn in the part's first guess, so a search cut short still compares them all. */
  private *sweep(): Generator<void, void, void> {
    const guess = 0;
    for (const [i, action] of this.setup.rootActions.entries()) {
      if (i > 0) yield;
      const line = this.line(guess);
      const played = line.play(action.command);
      if (played === 'out-of-budget') return;
      if (played === 'refused') {
        this.prior[i] = { value: 0, count: 1 };
        continue;
      }
      if (line.playTo(this.ownTurnOver, BALANCED) === 'out-of-budget') return;
      const { value, win } = valueOf(line.state, this.seat, this.weights);
      this.prior[i] = { value, count: 1 };
      if (win) this.wins[i]!.add(guess);
    }
  }

  /** Keeping and redrawing, each played on to the horizon in every guess in turn; a guess counts once both finished. */
  private *redraw(): Generator<void, void, void> {
    const done = (s: MatchState) => s.status === 'finished' || (s.status === 'active' && s.turnNumber >= REDRAW_HORIZON_TURN);
    for (const [slot, guess] of this.guesses.entries()) {
      if (slot > 0) yield;
      const found: { value: number; win: boolean }[] = [];
      for (const action of this.setup.rootActions) {
        const line = this.line(guess);
        const played = line.play(action.command);
        if (played === 'out-of-budget') return;
        if (played === 'refused') {
          found.push({ value: 0, win: false });
          continue;
        }
        if (line.playTo(done, BALANCED) === 'out-of-budget') return;
        found.push(valueOf(line.state, this.seat, this.weights));
      }
      found.forEach(({ value, win }, i) => {
        const edge = this.root.edges.get(this.setup.rootActions[i]!.key)!;
        edge.visits++;
        edge.value += value;
        const inGuess = this.byGuess[i]![slot]!;
        inGuess.visits++;
        inGuess.value += value;
        if (win) this.wins[i]!.add(guess);
      });
    }
  }

  private actionsAt(node: Node, line: Line | null): Action[] {
    if (node === this.root || !line) return widen(node.actions, node.visits);
    const state = line.state;
    const skipped = line.skips.of(this.seat);
    const listed = legalMoves({ state }, this.seat).filter(
      (m) => !(m.command.type === 'activateEffect' && skipped.has(m.command.sourceInstanceId)),
    );
    if (listed.length === 0) return [];
    const moves = sensibleMoves(state, this.seat, listed);
    const offered = new Set(moves.map((m) => m.id));
    // A node first reached in one guess may be reached in another where
    // other moves are legal; those join its list after the first ones.
    const known = new Set(node.actions.map((a) => a.key));
    if ([...offered].some((key) => !known.has(key))) {
      for (const d of order(state, this.seat, moves, skipped)) {
        const key = keyOf(d);
        if (known.has(key)) continue;
        const command = decisionCommand(d, moves);
        node.actions.push({ key, command, attach: command.type === 'attachDon' });
      }
    }
    return widen(node.actions, node.visits).filter((a) => offered.has(a.key));
  }

  private pick(node: Node, actions: readonly Action[]): Edge {
    const edges = actions.map((a) => edgeOf(node, a));
    for (const edge of edges) edge.offered++;
    const root = node === this.root;
    const rootIndex = (e: Edge) => this.setup.rootActions.indexOf(e.action);
    const fresh = edges.filter((e) => e.visits === 0);
    if (fresh.length > 0) {
      // The root tries its untried moves best sweep score first.
      if (!root) return fresh[0]!;
      const prior = (e: Edge) => {
        const p = this.prior[rootIndex(e)]!;
        return p.count ? p.value / p.count : -1;
      };
      return fresh.reduce((best, e) => (prior(e) > prior(best) ? e : best));
    }
    let best: Edge | null = null;
    let bestScore = -Infinity;
    for (const edge of edges) {
      let value = edge.value;
      let count = edge.visits;
      if (root) {
        const p = this.prior[rootIndex(edge)]!;
        value += p.value;
        count += p.count;
      }
      const score = value / count + EXPLORE * Math.sqrt(Math.log(edge.offered) / edge.visits);
      if (score > bestScore) {
        best = edge;
        bestScore = score;
      }
    }
    return best!;
  }

  /** One pass in one guess; false when the budget ran out, leaving the pass uncounted. */
  private pass(): boolean {
    let node = this.root;
    node.visits++;
    // Every root move is legal in the real game, so the root's move is picked
    // first and the guess after it: the one that move was tried in least,
    // earliest first. Each move then sees every guess in turn, which a
    // sure win needs and a fixed round of guesses beside UCB's own round of
    // moves would not give.
    let edge: Edge | null = this.pick(node, this.actionsAt(node, null));
    const index = this.setup.rootActions.indexOf(edge.action);
    const tried = this.tried[index]!;
    const slot = tried.indexOf(Math.min(...tried));
    tried[slot]!++;
    const guess = this.guesses[slot]!;
    const line = this.line(guess);
    const path: Edge[] = [];
    const seen = new Set<string>();
    let refused = false;
    for (;;) {
      if (!edge) {
        const actions = this.actionsAt(node, line);
        if (actions.length === 0) break;
        edge = this.pick(node, actions);
      }
      const fresh = edge.visits === 0;
      const played = line.play(edge.action.command);
      if (played === 'out-of-budget') return false;
      path.push(edge);
      if (played === 'refused') {
        refused = true;
        break;
      }
      if (line.playTo((s) => this.treeOver(s) || this.proToMove(s), BALANCED) === 'out-of-budget') return false;
      if (line.stuck || this.treeOver(line.state)) break;
      const key = publicSignature(line.state, this.seat);
      edge.children.set(key, (edge.children.get(key) ?? 0) + 1);
      // A move that came back to a position already on this pass changed
      // nothing Pro can see; the pass leaves the tree there.
      if (fresh || seen.has(key) || path.length >= MAX_DEPTH) break;
      seen.add(key);
      edge = null;
      let next = this.nodes.get(key);
      if (!next) {
        next = { actions: [], edges: new Map(), visits: 0 };
        this.nodes.set(key, next);
      }
      node = next;
      node.visits++;
    }
    if (path.length === 0) return false;
    let result: { value: number; win: boolean };
    if (refused) result = { value: 0, win: false };
    else {
      line.record = [];
      const found = this.playOut(line);
      if (!found) return false;
      result = found;
      path.at(-1)!.tail = line.record;
    }
    for (const edge of path) {
      edge.visits++;
      edge.value += result.value;
    }
    const inGuess = this.byGuess[index]![slot]!;
    inGuess.visits++;
    inGuess.value += result.value;
    if (result.win) this.wins[index]!.add(guess);
    return true;
  }

  /** The rest of a pass with the balanced style; on Pro's turn, the reply in both styles, keeping the worse. */
  private playOut(line: Line): { value: number; win: boolean } | null {
    if (this.setup.kind === 'defence') {
      if (line.playTo(this.proTurnStarts, BALANCED) === 'out-of-budget') return null;
      return valueOf(line.state, this.seat, this.weights);
    }
    if (line.playTo(this.ownTurnOver, BALANCED) === 'out-of-budget') return null;
    if (line.state.status === 'finished') return valueOf(line.state, this.seat, this.weights);
    const reply = worseReply(line, this.weights);
    return reply === 'out-of-budget' ? null : reply.kept;
  }

  /**
   * Whether a root move has a line that wins in every guess. A move whose
   * passes won in each of the part's guesses has its most walked line played
   * again in all of them, and again each time its visits have doubled since.
   */
  private checkSure(): boolean {
    if (this.setup.kind === 'redraw') return false;
    for (const [i, action] of this.setup.rootActions.entries()) {
      const edge = this.root.edges.get(action.key)!;
      if (this.wins[i]!.size < this.guesses.length) continue;
      if (this.checkedAt[i]! >= 0 && edge.visits < 2 * this.checkedAt[i]!) continue;
      this.checkedAt[i] = Math.max(1, edge.visits);
      const plan = this.planAfter(edge);
      const won = this.winsEverywhere(action, plan);
      if (won === 'out-of-budget') return false;
      if (won) {
        this.sure[i] = plan;
        return true;
      }
    }
    return false;
  }

  /** A root move and the plan after it in every guess: Pro's planned move where it sees the position the plan foresaw, the balanced style after. */
  private winsEverywhere(action: Action, plan: readonly PlanStep[]): boolean | 'out-of-budget' {
    for (let guess = 0; guess < PRO_GUESSES; guess++) {
      const line = this.line(guess);
      const played = line.play(action.command);
      if (played === 'out-of-budget') return 'out-of-budget';
      if (played === 'refused') return false;
      for (const step of plan) {
        if (line.playTo((s) => this.treeOver(s) || this.proToMove(s), BALANCED) === 'out-of-budget') return 'out-of-budget';
        if (line.stuck || this.treeOver(line.state) || publicSignature(line.state, this.seat) !== step.signature) break;
        const next = line.play(step.command);
        if (next === 'out-of-budget') return 'out-of-budget';
        if (next === 'refused') return false;
      }
      const found = this.playOut(line);
      if (!found) return 'out-of-budget';
      if (!found.win) return false;
    }
    return true;
  }

  /** The tree's most walked line after a root move: at each step the position seen most often and its most walked move. */
  private planAfter(edge: Edge): PlanStep[] {
    const plan: PlanStep[] = [];
    const seen = new Set<string>();
    for (let e = edge; plan.length < MAX_DEPTH; ) {
      let child: string | null = null;
      let most = 0;
      for (const [key, count] of e.children) {
        if (count > most) {
          child = key;
          most = count;
        }
      }
      const node = child && !seen.has(child) ? this.nodes.get(child) : undefined;
      let best: Edge | null = null;
      for (const candidate of node?.edges.values() ?? []) {
        if (candidate.visits >= PLAN_VISITS && (!best || candidate.visits > best.visits)) best = candidate;
      }
      // Where the tree's walked line ends, the plan goes on with the moves
      // the last pass to leave the tree there played.
      if (!child || !best) return [...plan, ...e.tail];
      seen.add(child);
      plan.push({ signature: child, command: best.action.command });
      e = best;
    }
    return plan;
  }
}

export interface ReplyValues {
  /** The value after each style's reply, as far as the budget let it play. */
  balanced: { value: number; win: boolean };
  aggressive: { value: number; win: boolean } | null;
  /** The worse of the two, the pass's value. */
  kept: { value: number; win: boolean };
}

/**
 * The other player's reply from where Pro's turn ended, played once with
 * each engine style; the aggressive one is not played when the balanced one
 * already wins for them.
 */
function worseReply(line: Line, weights: ScoreWeights): ReplyValues | 'out-of-budget' {
  const proTurnStarts = (s: MatchState) => s.status === 'finished' || (s.status === 'active' && s.activeSeat === line.seat);
  const play = (style: OnePieceBotAgent) => {
    const reply = line.fork();
    return reply.playTo(proTurnStarts, style) === 'out-of-budget' ? null : valueOf(reply.state, line.seat, weights);
  };
  const balanced = play(BALANCED);
  if (!balanced) return 'out-of-budget';
  if (balanced.value === 0) return { balanced, aggressive: null, kept: balanced };
  const aggressive = play(AGGRESSIVE);
  if (!aggressive) return 'out-of-budget';
  return { balanced, aggressive, kept: aggressive.value < balanced.value ? aggressive : balanced };
}

/** The reply step of a pass on its own, from a state where Pro's turn has just ended, for tests. */
export function replyValues(state: MatchState, seat: Seat, steps: number, weights: ScoreWeights = PRO_WEIGHTS): ReplyValues | 'out-of-budget' {
  return worseReply(Line.start(state, seat, new Budget({ ms: Infinity, steps }), new Set()), weights);
}

/** One root move as every part of a search found it, added up. */
export interface RootTotal {
  visits: number;
  value: number;
  prior: number;
  priors: number;
  sure: boolean;
  plan: PlanStep[];
}

/** Every part's roots added up, the parts in the order of their first guess. */
export function rootTotals(parts: readonly TreePart[]): { sorted: TreePart[]; candidates: BotDecision[]; totals: RootTotal[] } {
  const sorted = [...parts].sort((a, b) => Math.min(...a.guesses) - Math.min(...b.guesses));
  const candidates = sorted[0]!.candidates;
  const totals = candidates.map((_, c) => {
    let sure = false;
    let visits = 0;
    let value = 0;
    let prior = 0;
    let priors = 0;
    let plan: PlanStep[] = [];
    let planVisits = -1;
    for (const part of sorted) {
      const r = part.roots[c]!;
      visits += r.visits;
      value += r.value;
      prior += r.prior;
      priors += r.priors;
      // A sure part's line is the one that won everywhere, so it is the plan.
      if (r.sure && !sure) {
        sure = true;
        plan = r.plan;
        planVisits = Infinity;
      } else if (r.visits > planVisits) {
        plan = r.plan;
        planVisits = r.visits;
      }
    }
    return { visits, value, prior, priors, sure, plan };
  });
  return { sorted, candidates, totals };
}

/** A root move's average value over its passes, -1 with none. */
export const meanValue = (t: RootTotal) => (t.visits ? t.value / t.visits : -1);
/** A root move's average value in the opening sweep, -1 with none. */
export const priorValue = (t: RootTotal) => (t.priors ? t.prior / t.priors : -1);

/**
 * Every root move, best first: a sure move first, more walked first among
 * sure moves; else the move walked most often, then the best average value;
 * moves no pass went through by their sweep score; the earlier move on any
 * tie. The first is the move mergeTree takes.
 */
export function rankRoots(totals: readonly RootTotal[]): number[] {
  return totals
    .map((_, c) => c)
    .sort((a, b) => {
      const x = totals[a]!;
      const y = totals[b]!;
      if (x.sure !== y.sure) return x.sure ? -1 : 1;
      if (x.visits !== y.visits) return y.visits - x.visits;
      if (!x.sure && meanValue(x) !== meanValue(y)) return meanValue(y) - meanValue(x);
      if (!x.sure && x.visits === 0 && priorValue(x) !== priorValue(y)) return priorValue(y) - priorValue(x);
      return a - b;
    });
}

/**
 * The choice from every part of one search: a root move a part found sure;
 * else the move walked most often, then the best average value; else, with
 * no pass finished, the best sweep score; else the balanced style's pick,
 * the first move.
 */
export function mergeTree(parts: readonly TreePart[]): SearchResult {
  const { sorted, candidates, totals } = rootTotals(parts);
  const c = rankRoots(totals)[0]!;
  return resultOf(candidates[c]!, {
    steps: sorted.reduce((n, p) => n + p.steps, 0),
    samples: Math.max(1, new Set(sorted.flatMap((p) => p.dealt)).size),
    lines: totals.reduce((n, t) => n + t.visits, 0),
    ownTurnLines: totals.reduce((n, t) => n + t.priors, 0),
    sureWin: totals[c]!.sure,
    plan: totals[c]!.plan,
  });
}

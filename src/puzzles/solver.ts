// The exact solver for lethal puzzles: can the player to move win before
// their turn ends, whatever the defender does, and in how many ways?
//
// It searches every move the board offers both players (adapter.legalMoves)
// from the position to the end of the attacker's turn, with the defender's
// whole hand known. A position is won when the attacker has a move that wins
// it; a defender's choice is won only when every answer the defender has
// still loses. Ending the turn, or any line that reaches the next turn, is a
// loss: the goal is to win this turn.
//
// A winning line is the set of moves the attacker makes, whatever their
// order: attacking with Zoro and then Luffy is the same line as Luffy and
// then Zoro, and giving DON!! to the Leader then a Character the same as the
// other way round. Moves are told apart by the cards they name, not by which
// copy, so playing either of two copies of a card is one line. A line that
// adds moves to another winning line is not a line of its own (addMinimal):
// winning with two attacks, and with the same two attacks after an effect
// that changed nothing, is one line. Lines are
// counted against the best defence: at the defender's turn to answer, the
// answer that leaves the attacker the fewest lines counts. Each position
// (key.ts) is weighed once however many move orders reach it.
//
// Exact over the board's moves: where a prompt allows a pick of several
// cards, the board offers at most MAX_SELECTION_MOVES of the picks the engine
// accepts (adapter.ts), and so does the solver.
import {
  applyMove,
  isFinished,
  judgePrompts,
  legalMoves,
  MAX_SELECTION_MOVES,
  seatsToMove,
  settleJudgePrompts,
  type Match,
  type Move,
  type Seat,
} from '../engine/adapter.ts';
import { positionKey } from './key.ts';

export interface Outcome {
  win: boolean;
  /** Winning lines against the best defence, up to the cap asked for; 0 when the position is lost. */
  lines: number;
}

export interface SolveOptions {
  /** Positions the solver may weigh before it gives up. */
  maxPositions?: number;
  /** Lines to count up to; 1 only proves a win. Default Infinity. */
  cap?: number;
}

export class SolverLimitError extends Error {
  readonly positions: number;
  constructor(positions: number) {
    super(`The solver stopped after weighing ${positions} positions without an answer.`);
    this.name = 'SolverLimitError';
    this.positions = positions;
  }
}

export const DEFAULT_MAX_POSITIONS = 200_000;

export interface LineStep {
  seat: Seat;
  move: Move;
}

interface Child {
  move: Move;
  match: Match;
}

/**
 * One puzzle's search. Positions it has weighed are kept, so asking it about
 * a later position of the same puzzle (as the defender's answers do) reuses
 * the earlier work.
 *
 * Every question takes a cap on the lines to count. With a cap of 1 the
 * search only proves a win and stops at the first winning move; a cap of 2
 * tells one answer from several; Infinity counts every line.
 */
export class LethalSolver {
  readonly attacker: Seat;
  readonly turn: number;
  // The winning lines from each position weighed, as plans (planWith), at
  // most the cap they were asked with; exact is false when they reached that
  // cap and there may be more.
  private readonly memo = new Map<string, { plans: ReadonlySet<string>; exact: boolean }>();
  private readonly maxPositions: number;
  positions = 0;

  constructor(start: Match, attacker: Seat, options: SolveOptions = {}) {
    this.attacker = attacker;
    this.turn = start.state.turnNumber;
    this.maxPositions = options.maxPositions ?? DEFAULT_MAX_POSITIONS;
  }

  /** Whether the attacker can still force a win from this position, and in how many lines, up to cap. */
  outcome(match: Match, cap = Infinity): Outcome {
    const lines = this.solve(settle(match), cap).size;
    return { win: lines > 0, lines };
  }

  /**
   * The defender's best answer: one that refutes the attack when the
   * attacker has slipped, else the one leaving the attacker fewest lines
   * (counted up to cap). An answer that loses on the spot counts as worse
   * than any line, even though it leaves only one: otherwise the defender
   * would rather take a lost hit than spend a counter that makes the
   * attacker find a harder win. Ties go to the first the board lists, so the
   * same position always gets the same answer.
   */
  bestDefence(match: Match, cap = 4): Move | null {
    const settled = settle(match);
    const seat = this.toMove(settled);
    if (!seat || seat === this.attacker) return null;
    let best: { move: Move; lines: number } | null = null;
    for (const child of this.children(settled, seat)) {
      const lines = isFinished(child.match) && child.match.state.winner === this.attacker ? cap + 1 : this.solve(child.match, cap).size;
      if (!best || lines < best.lines) best = { move: child.move, lines };
      if (lines === 0) break;
    }
    return best?.move ?? null;
  }

  /** The attacker's winning moves from this position, in the order the board would try them. */
  winningMoves(match: Match): Move[] {
    const settled = settle(match);
    if (this.toMove(settled) !== this.attacker) return [];
    const moves: Move[] = [];
    for (const child of this.children(settled, this.attacker)) {
      if (this.solve(child.match, 1).size > 0) moves.push(child.move);
    }
    return moves;
  }

  /**
   * A winning line from this position: the attacker's first winning move at
   * each turn to move, the best defence at each of the defender's. Null when
   * the position is lost.
   */
  line(match: Match): LineStep[] | null {
    let current = settle(match);
    if (this.solve(current, 1).size === 0) return null;
    const line: LineStep[] = [];
    while (!this.terminal(current)) {
      const seat = this.toMove(current);
      if (!seat) break;
      const defence = seat === this.attacker ? null : this.bestDefence(current);
      let next: Child | undefined;
      for (const child of this.children(current, seat)) {
        if (seat === this.attacker ? this.solve(child.match, 1).size > 0 : child.move.id === defence?.id) {
          next = child;
          break;
        }
      }
      if (!next) break;
      line.push({ seat, move: next.move });
      current = next.match;
    }
    return line;
  }

  private terminal(match: Match): boolean {
    return isFinished(match) || this.turnOver(match);
  }

  private turnOver(match: Match): boolean {
    return match.state.turnNumber !== this.turn || match.state.activeSeat !== this.attacker;
  }

  private toMove(match: Match): Seat | null {
    if (this.terminal(match)) return null;
    return seatsToMove(match)[0] ?? null;
  }

  // The winning lines from a position, at most cap of them.
  private solve(match: Match, cap: number): ReadonlySet<string> {
    if (isFinished(match)) return match.state.winner === this.attacker ? WON : LOST;
    if (this.turnOver(match)) return LOST;
    const key = positionKey(match.state);
    const known = this.memo.get(key);
    if (known && (known.exact || known.plans.size >= cap)) return firstOf(known.plans, cap);
    if (++this.positions > this.maxPositions) throw new SolverLimitError(this.maxPositions);

    const seat = this.toMove(match);
    let plans: ReadonlySet<string> = LOST;
    if (seat === this.attacker) {
      const found = new Set<string>();
      for (const child of this.children(match, seat)) {
        const token = moveToken(match, child.move);
        // A child's plans may repeat ones found through another move order,
        // so it is asked for as many more as have been found already.
        for (const plan of this.solve(child.match, cap + found.size)) {
          addMinimal(found, planWith(plan, token));
          if (found.size >= cap) break;
        }
        if (found.size >= cap) break;
      }
      plans = found;
    } else if (seat) {
      let fewest: ReadonlySet<string> | null = null;
      for (const child of this.children(match, seat)) {
        const answer = this.solve(child.match, cap);
        if (!fewest || answer.size < fewest.size) fewest = answer;
        if (answer.size === 0) break;
      }
      plans = fewest ?? LOST;
    }
    plans = firstOf(plans, cap);
    this.memo.set(key, { plans, exact: plans.size < cap });
    return plans;
  }

  // Each distinct position the seat can move to, made one at a time so a
  // search that has its answer stops making them. Ending the turn loses the
  // puzzle, so the attacker's endTurn is weighed as a loss and not played.
  private *children(match: Match, seat: Seat): Generator<Child> {
    const seen = new Set<string>();
    const picks = new Map<string, number>();
    for (const move of ordered(legalMoves(match, seat, { uncheckedPicks: true }), seat === this.attacker)) {
      if (move.command.type === 'endTurn' && seat === this.attacker) continue;
      const several = move.unchecked && move.choice && move.choice.max > 1 ? move.choice.promptId : null;
      if (several && (picks.get(several) ?? 0) >= MAX_SELECTION_MOVES) continue;
      const result = applyMove(match, move);
      if (!result.accepted) continue;
      if (several) picks.set(several, (picks.get(several) ?? 0) + 1);
      const next = settle(result.match);
      // The attacker's moves are told apart by their tokens too: two attacks
      // that each end the game reach the same finished position but are two
      // lines. Two copies of a card, with one token, stay one child.
      const position = this.terminalKey(next) ?? positionKey(next.state);
      const childKey = seat === this.attacker ? `${moveToken(match, move)}|${position}` : position;
      if (seen.has(childKey)) continue;
      seen.add(childKey);
      yield { move, match: next };
    }
  }

  // Finished games and passed turns are told apart only by who won.
  private terminalKey(match: Match): string | null {
    if (isFinished(match)) return `finished:${match.state.winner}`;
    if (this.turnOver(match)) return 'turn-over';
    return null;
  }
}

const WON: ReadonlySet<string> = new Set(['']);
const LOST: ReadonlySet<string> = new Set();

function firstOf(plans: ReadonlySet<string>, cap: number): ReadonlySet<string> {
  if (plans.size <= cap) return plans;
  return new Set([...plans].slice(0, cap));
}

// A plan is its moves' tokens, sorted, so the order they were made in does not count.
function planWith(plan: string, token: string): string {
  return plan === '' ? token : [...plan.split('\n'), token].sort().join('\n');
}

// Adds a plan unless a plan already found wins with some of its moves, and
// drops the found plans it wins with fewer moves than. A move that changes
// nothing that matters, such as an effect with no DON!! to give, then makes
// no line of its own. Attacks are tried first (ATTACKER_ORDER), so the
// shorter plan is usually the one found first.
function addMinimal(found: Set<string>, plan: string) {
  const tokens = plan.split('\n');
  for (const other of found) {
    if (within(other.split('\n'), tokens)) return;
  }
  for (const other of [...found]) {
    if (within(tokens, other.split('\n'))) found.delete(other);
  }
  found.add(plan);
}

// Whether every token of a, counted with repeats, is among b's; both sorted.
function within(a: string[], b: string[]): boolean {
  if (a.length > b.length) return false;
  let j = 0;
  for (const token of a) {
    while (j < b.length && b[j]! < token) j++;
    if (j >= b.length || b[j] !== token) return false;
    j++;
  }
  return true;
}

// A move by the cards it names, not by which copy of a card, such as
// "attack OP01-025 > leader ST02-001". Answers to prompts are named by the
// prompt's source card, the cards picked and the option taken.
function moveToken(match: Match, move: Move): string {
  const card = (id: string | undefined) => {
    const instance = id ? match.state.cards[id] : undefined;
    if (!instance) return String(id);
    return instance.zone === 'leader' ? `leader ${instance.cardId}` : instance.cardId;
  };
  const c = move.command;
  switch (c.type) {
    case 'declareAttack':
      return `attack ${card(c.attackerId)} > ${card(c.targetId)}`;
    case 'attachDon':
      return `don ${card(c.targetId)}`;
    case 'playCard':
      return `play ${card(c.instanceId)}`;
    case 'activateEffect':
      return `activate ${card(c.sourceInstanceId)}`;
    case 'resolvePrompt': {
      const prompt = match.state.promptQueue.find((p) => p.id === c.promptId);
      const picked = (c.selectedIds ?? []).map(card).sort().join(', ');
      const intent = prompt?.resolutionContext?.intent ?? '';
      return `answer ${intent} ${prompt?.sourceCardId ?? ''}: ${picked} ${c.optionId ?? ''} ${c.iterations ?? ''}`.trim();
    }
    default:
      return c.type;
  }
}

// The order moves are tried in, so a proof finds its win, or a refutation,
// early. The attacker tries attacks first and giving DON!! last; the
// defender tries its answers before passing. Order changes only how soon the
// search stops, never its answer, and is stable, so the same position always
// gives the same line.
const ATTACKER_ORDER: Record<string, number> = {
  declareAttack: 0,
  playCard: 1,
  activateEffect: 2,
  resolvePrompt: 3,
  attachDon: 4,
};

function ordered(moves: Move[], attacker: boolean): Move[] {
  const rank = (m: Move) => {
    if (!attacker) return m.command.type === 'resolvePrompt' && (m.command.selectedIds?.length ?? 1) === 0 ? 1 : 0;
    return ATTACKER_ORDER[m.command.type] ?? 5;
  };
  return moves
    .map((move, i) => ({ move, i, r: rank(move) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.move);
}

/** Settles prompts only the engine's judge can answer, as the board does. */
export function settle(match: Match): Match {
  let current = match;
  while (judgePrompts(current).length > 0) {
    const before = judgePrompts(current).length;
    current = settleJudgePrompts(current);
    if (judgePrompts(current).length >= before) break;
  }
  return current;
}

export interface Proof extends Outcome {
  /** Positions weighed. */
  positions: number;
  ms: number;
  line: LineStep[] | null;
}

/** Solves a puzzle's start position. */
export function prove(start: Match, attacker: Seat, options: SolveOptions = {}): Proof {
  const started = performance.now();
  const solver = new LethalSolver(start, attacker, options);
  const outcome = solver.outcome(start, options.cap ?? Infinity);
  const line = outcome.win ? solver.line(start) : null;
  return { ...outcome, positions: solver.positions, ms: Math.round(performance.now() - started), line };
}

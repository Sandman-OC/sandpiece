// The page's side of a bot: what it sends the bot about a match, and how it
// checks the bot's answer before the move reaches the engine.
import { legalMoves, otherSeat, type Match, type Move, type Seat } from '../engine/adapter.ts';
import { seatView } from '../engine/seat-view.ts';
import type { EngineCommand } from '@tcg/op-engine';
import { publicSignature, type PlanStep } from './plan.ts';
import { skippedEffect } from './policy.ts';
import { DEFAULT_BUDGETS, type BotBudget, type BotDecision, type BotLevel, type BotRequest } from './protocol.ts';

/**
 * What a bot keeps between its moves in one turn, all of it from its own
 * earlier views and replies:
 *
 * - the effects it skipped. The engine lets a player activate an effect, skip
 *   it at its optional prompt, and activate it once more, which changes
 *   nothing; a bot weighing the two as equal would go round that forever, so
 *   its legal moves leave out an effect it skipped this turn. The engine also
 *   accepts some activations that change nothing at all, not even marking the
 *   effect used (EB04-016 with nothing to pay), and those are left out too
 *   once the board the seat sees is the same after one as before it;
 * - the plan its last reply left (plan.ts).
 */
export class BotMemory {
  private turn = -1;
  private readonly skipped = new Set<string>();
  private activated: { key: string; seat: Seat; before: string } | null = null;
  plan: PlanStep[] = [];

  movesFor(match: Match, seat: Seat): Move[] {
    this.sync(match);
    const activated = this.activated;
    this.activated = null;
    if (activated?.seat === seat && publicSignature(match.state, seat) === activated.before) this.skipped.add(activated.key);
    const moves = legalMoves(match, seat);
    const kept = moves.filter(
      (m) => !(m.command.type === 'activateEffect' && this.skipped.has(`${seat}:${m.command.sourceInstanceId}`)),
    );
    return kept.length > 0 ? kept : moves;
  }

  /** Notes a command the seat is about to play in this match, and the plan its reply left. */
  record(match: Match, command: EngineCommand, plan: PlanStep[] = []): void {
    this.sync(match);
    this.plan = plan;
    const skipped = skippedEffect(match.state, command);
    if (skipped) this.skipped.add(`${command.seat}:${skipped}`);
    this.activated =
      command.type === 'activateEffect'
        ? { key: `${command.seat}:${command.sourceInstanceId}`, seat: command.seat, before: publicSignature(match.state, command.seat) }
        : null;
  }

  private sync(match: Match) {
    if (match.state.turnNumber === this.turn) return;
    this.turn = match.state.turnNumber;
    this.skipped.clear();
    this.activated = null;
    this.plan = [];
  }
}

export function botRequest(
  match: Match,
  seat: Seat,
  level: BotLevel,
  seed: string,
  options: { budget?: BotBudget; openDeckLists?: boolean; memory?: BotMemory } = {},
): BotRequest {
  return {
    level,
    seed,
    budget: options.budget ?? DEFAULT_BUDGETS[level],
    view: seatView(match, seat),
    moves: options.memory ? options.memory.movesFor(match, seat) : legalMoves(match, seat),
    ...(options.openDeckLists ? { opponentDeckList: [...match.state.config.players[otherSeat(seat)].mainDeck] } : {}),
    ...(options.memory?.plan.length ? { plan: options.memory.plan } : {}),
  };
}

export type CheckedDecision = { ok: true; command: EngineCommand; move: Move | null } | { ok: false; reason: string };

/** Accepts only a listed move, or a pick of cards for a listed pick-of-cards prompt. */
export function checkDecision(decision: BotDecision, moves: readonly Move[]): CheckedDecision {
  if ('moveId' in decision) {
    const move = moves.find((m) => m.id === decision.moveId);
    return move ? { ok: true, command: move.command, move } : { ok: false, reason: `not a legal move: ${decision.moveId}` };
  }
  const { command } = decision;
  const spec = moves.find((m) => m.choice?.promptId === command.promptId && m.seat === command.seat)?.choice;
  if (!spec) return { ok: false, reason: `no pick of cards is asked for by prompt ${command.promptId}` };
  const ids = command.selectedIds ?? [];
  const options = new Set(spec.options.map((o) => o.id));
  if (ids.length < spec.min || ids.length > spec.max || new Set(ids).size !== ids.length || !ids.every((id) => options.has(id))) {
    return { ok: false, reason: `not a pick the prompt allows: ${ids.join(', ')}` };
  }
  const clean: EngineCommand = { type: 'resolvePrompt', seat: command.seat, promptId: command.promptId, selectedIds: [...ids] };
  return { ok: true, command: clean, move: null };
}

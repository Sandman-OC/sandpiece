// The page's side of a bot: what it sends the bot about a match, and how it
// checks the bot's answer before the move reaches the engine.
import { legalMoves, otherSeat, type Match, type Move, type Seat } from '../engine/adapter.ts';
import { canSee, seatView } from '../engine/seat-view.ts';
import type { EngineCommand, MatchState } from '@tcg/op-engine';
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
 * - the plan its last reply left (plan.ts);
 *
 * and for the whole match, what it saw of the other player's cards: every
 * card of theirs it could see when it was asked to move (Characters, the
 * Stage, the trash, so every counter they spent and Event they used), and
 * every card the game log says they revealed (a search adding a card to
 * their hand, a [Trigger], a cost paid by revealing). When such a card goes
 * back to a hand, a deck or face-down Life, the bot still knows what it is,
 * as a player at the table would. Only public facts are kept: a card
 * counts only once the seat could see it or the log showed it to both
 * players.
 */
export class BotMemory {
  private turn = -1;
  private matchSeed: MatchState['config']['seed'] | null = null;
  private readonly seen = new Map<string, string>();
  private logsRead = 0;
  private readonly skipped = new Set<string>();
  private activated: { key: string; seat: Seat; before: string } | null = null;
  plan: PlanStep[] = [];

  movesFor(match: Match, seat: Seat): Move[] {
    this.sync(match);
    this.observe(match, seat);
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

  /**
   * The other player's cards the seat saw and cannot see now, by instance id.
   * Instance ids never change as a card moves, and the engine numbers them
   * before the first shuffle, so they say nothing a player could not track.
   */
  revealed(match: Match, seat: Seat): Record<string, string> {
    this.observe(match, seat);
    const hidden: Record<string, string> = {};
    for (const [id, cardId] of this.seen) {
      const instance = match.state.cards[id];
      if (instance && !canSee(seat, instance)) hidden[id] = cardId;
    }
    return hidden;
  }

  private observe(match: Match, seat: Seat) {
    const { state } = match;
    if (state.config.seed !== this.matchSeed || state.logHistory.length < this.logsRead) {
      this.matchSeed = state.config.seed;
      this.seen.clear();
      this.logsRead = 0;
    }
    const other = otherSeat(seat);
    for (const instance of Object.values(state.cards)) {
      if (instance.owner === other && instance.zone !== 'leader' && canSee(seat, instance)) {
        this.seen.set(instance.instanceId, instance.cardId);
      }
    }
    // A card revealed and then hidden between two of the seat's moves, such
    // as one the other player searched out on their own turn, is seen only
    // in the log. The engine names a revealed card in a public entry whose
    // words say "reveals", with the card among its targets.
    for (const entry of state.logHistory.slice(this.logsRead)) {
      if (entry.visibility !== 'public' || !/\breveals\b/.test(entry.message)) continue;
      for (const id of entry.targetIds) {
        const instance = state.cards[id];
        if (instance?.owner === other) this.seen.set(id, instance.cardId);
      }
    }
    this.logsRead = state.logHistory.length;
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
    ...((level === 'pro' || level === 'pro-sampling') && options.memory ? { revealed: options.memory.revealed(match, seat) } : {}),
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

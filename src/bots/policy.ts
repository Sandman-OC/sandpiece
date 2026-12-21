// TCG Engines' fixed-rule bot styles, run on a filled-in seat view, and the
// bridge from the engine command a style picks to one of the seat's legal
// moves.
import {
  aggressiveAgent,
  applyCommand,
  commandFromDescriptor,
  getLegalCommands,
  heuristicAgent,
  resolveBotPromptCommand,
  type EngineCommand,
  type MatchState,
  type OnePieceBotAgent,
} from '@tcg/op-engine';
import { moveId, type Move, type Seat } from '../engine/adapter.ts';
import type { BotDecision } from './protocol.ts';

/** The engine's balanced style, its promoted default. */
export const BALANCED: OnePieceBotAgent = heuristicAgent;
/** The engine's life-race style. */
export const AGGRESSIVE: OnePieceBotAgent = aggressiveAgent;

export function pendingPrompt(state: MatchState) {
  return state.promptQueue.find((p) => p.status === 'pending');
}

/**
 * The Character or Leader whose effect this command skips at its optional
 * prompt, when it does. The engine offers that effect again straight after,
 * so a seat that skipped it is not offered it again that turn (host.ts), and
 * neither is a seat in a simulated line.
 */
export function skippedEffect(state: MatchState, command: EngineCommand): string | null {
  if (command.type !== 'resolvePrompt' || command.optionId !== 'no') return null;
  const prompt = state.promptQueue.find((p) => p.id === command.promptId);
  const context = prompt?.resolutionContext;
  return context?.intent === 'effectOptional' && prompt?.context.trigger === 'activateMain' ? context.sourceInstanceId : null;
}

/** The effects the engine lists for the seat that its moves leave out, because it skipped them this turn. */
export function withheldEffects(state: MatchState, seat: Seat, moves: readonly Move[]): Set<string> {
  const offered = new Set(moves.flatMap((m) => (m.command.type === 'activateEffect' ? [m.command.sourceInstanceId] : [])));
  return new Set(
    getLegalCommands(state, seat).flatMap((d) =>
      d.type === 'activateEffect' && d.sourceId && !offered.has(d.sourceId) ? [d.sourceId] : [],
    ),
  );
}

function legalFor(state: MatchState, seat: Seat, skipped: ReadonlySet<string>) {
  return getLegalCommands(state, seat).filter(
    (d) => d.seat === seat && d.type !== 'concede' && !(d.type === 'activateEffect' && d.sourceId && skipped.has(d.sourceId)),
  );
}

/** The command a style picks for the seat in this state, leaving out effects it skipped this turn. */
export function styleCommand(
  state: MatchState,
  seat: Seat,
  agent: OnePieceBotAgent,
  skipped: ReadonlySet<string> = new Set(),
): EngineCommand {
  const prompt = pendingPrompt(state);
  if (prompt && prompt.seat === seat) {
    if (prompt.resolutionContext?.intent === 'loopIterations') return resolveBotPromptCommand(state, prompt)!;
    return agent.resolvePrompt?.(state, prompt) ?? resolveBotPromptCommand(state, prompt)!;
  }
  return agent.choose(state, seat, legalFor(state, seat, skipped)) ?? { type: 'endTurn', seat };
}

/** A legal command picked at random, for lines that stray from a style. */
export function randomCommand(
  state: MatchState,
  seat: Seat,
  random: () => number,
  skipped: ReadonlySet<string> = new Set(),
): EngineCommand | null {
  const prompt = pendingPrompt(state);
  if (prompt && prompt.seat === seat) {
    const enabled = prompt.options.filter((o) => o.enabled !== false);
    if (prompt.choiceKind === 'confirm' || prompt.choiceKind === 'chooseOption') {
      const option = enabled[Math.floor(random() * enabled.length)];
      return option ? { type: 'resolvePrompt', seat, promptId: prompt.id, optionId: option.id } : null;
    }
    return null;
  }
  const legal = legalFor(state, seat, skipped);
  const descriptor = legal[Math.floor(random() * legal.length)];
  if (!descriptor) return null;
  if (descriptor.type === 'declareAttack' && descriptor.targetIds?.length) {
    const targetId = descriptor.targetIds[Math.floor(random() * descriptor.targetIds.length)]!;
    return { type: 'declareAttack', seat, attackerId: descriptor.sourceId!, targetId };
  }
  return commandFromDescriptor(state, seat, descriptor);
}

/**
 * The legal move a command stands for. The styles attach several DON!! in one
 * command and leave a Character's slot open where the moves name it, so those
 * match the move with the same card and target, and a pick of cards the
 * moves do not list matches the listed pick closest to it.
 */
export function toDecision(command: EngineCommand, moves: readonly Move[]): BotDecision | null {
  const id = moveId(command);
  const exact = moves.find((m) => m.id === id);
  if (exact) return { moveId: exact.id };
  const same = (pick: (m: Move) => boolean) => {
    const found = moves.find(pick);
    return found ? { moveId: found.id } : null;
  };
  switch (command.type) {
    case 'attachDon':
      return same((m) => m.command.type === 'attachDon' && m.command.targetId === command.targetId);
    case 'playCard':
      return same(
        (m) =>
          m.command.type === 'playCard' &&
          m.command.instanceId === command.instanceId &&
          (command.slotIndex === undefined || m.command.slotIndex === command.slotIndex),
      );
    case 'resolvePrompt': {
      if (command.selectedIds) {
        const ids = command.selectedIds;
        const listed = same(
          (m) =>
            m.command.type === 'resolvePrompt' &&
            m.command.promptId === command.promptId &&
            sameSet(m.command.selectedIds ?? [], ids),
        );
        if (listed) return listed;
        // A pick the moves do not list may break a rule the prompt does not
        // state, such as a total power limit, and a style choosing in a guess
        // can make one: the listed picks are the ones the engine accepted, so
        // the bot takes the listed pick closest to its own.
        const chosen = new Set(ids);
        let closest: { move: Move; score: number } | null = null;
        for (const m of moves) {
          if (m.command.type !== 'resolvePrompt' || m.command.promptId !== command.promptId || !m.command.selectedIds) continue;
          const picked = m.command.selectedIds;
          const score = picked.filter((x) => chosen.has(x)).length * 2 - picked.filter((x) => !chosen.has(x)).length;
          if (!closest || score > closest.score) closest = { move: m, score };
        }
        return closest ? { moveId: closest.move.id } : null;
      }
      if (command.optionId !== undefined) {
        return same(
          (m) =>
            m.command.type === 'resolvePrompt' &&
            m.command.promptId === command.promptId &&
            m.command.optionId === command.optionId,
        );
      }
      if (command.iterations !== undefined) {
        return same(
          (m) =>
            m.command.type === 'resolvePrompt' &&
            m.command.promptId === command.promptId &&
            m.command.iterations === command.iterations,
        );
      }
      return null;
    }
    default:
      return null;
  }
}

function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x) => b.includes(x));
}

/** The command a decision stands for, to play it forward in a simulation. */
export function decisionCommand(decision: BotDecision, moves: readonly Move[]): EngineCommand {
  if ('command' in decision) return decision.command;
  return moves.find((m) => m.id === decision.moveId)!.command;
}

/** The next state, or null when the engine refuses the command. */
export function simulate(state: MatchState, command: EngineCommand): MatchState | null {
  const result = applyCommand(state, command);
  return result.accepted ? result.state : null;
}

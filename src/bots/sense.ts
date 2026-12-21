// Choices no level makes, whatever its style. An audit of the board's first
// computer over 40 seeded games found it attacking into stronger cards,
// spending counters on attacks already failing, skipping [Trigger]s, ending
// turns with a card it could play, and letting attacks through that a
// [Blocker] could take. Every level now chooses only among the moves these
// rules leave; easy stays weaker by its style and its random moves, not by
// these mistakes.
import { projectStateForSeat, type MatchState } from '@tcg/op-engine';
import type { Move, Seat } from '../engine/adapter.ts';

/** Each Leader's and Character's power as the board shows it, every effect counted. */
export function powers(state: MatchState): Map<string, number> {
  const view = projectStateForSeat(state, 'judge');
  const result = new Map<string, number>();
  for (const player of Object.values(view.players)) {
    for (const card of [player.leader, ...player.characters]) {
      if (card?.instanceId && card.power !== null) result.set(card.instanceId, card.power);
    }
  }
  return result;
}

/** Whether the battle under way hits: the attacker needs at least the target's power. */
export function battleHits(state: MatchState, power = powers(state)): boolean | null {
  const battle = state.battle;
  if (!battle) return null;
  const attack = power.get(battle.attackerId);
  const defence = power.get(battle.targetId);
  return attack === undefined || defence === undefined ? null : attack >= defence;
}

const declines = (m: Move) =>
  m.command.type === 'resolvePrompt' && (m.command.selectedIds ?? []).every((id) => id === 'skip');

/**
 * The moves left once the rules above are applied, read from a state filled
 * in from the seat's view: every power they compare is one the seat can see.
 * A rule that would leave nothing leaves the moves as they were.
 */
export function sensibleMoves(state: MatchState, seat: Seat, moves: readonly Move[]): Move[] {
  const keep = (pick: (m: Move) => boolean) => {
    const kept = moves.filter(pick);
    return kept.length > 0 ? kept : [...moves];
  };
  const prompt = state.promptQueue.find((p) => p.status === 'pending' && p.seat === seat);
  const intent = prompt?.resolutionContext?.intent;
  if (prompt && intent === 'lifeTrigger') {
    return keep((m) => m.command.type === 'resolvePrompt' && m.command.optionId === 'activate');
  }
  if (prompt && (intent === 'battleCounter' || intent === 'battleBlocker')) {
    const hits = battleHits(state);
    if (hits === null) return [...moves];
    // A counter or a block only matters against an attack that would hit.
    if (!hits) return keep(declines);
    return intent === 'battleBlocker' ? keep((m) => !declines(m)) : [...moves];
  }
  if (prompt) return [...moves];
  const power = powers(state);
  const plays = moves.some((m) => m.command.type === 'playCard');
  return keep((m) => {
    if (m.command.type === 'endTurn') return !plays;
    if (m.command.type === 'declareAttack') {
      const attack = power.get(m.command.attackerId);
      const defence = power.get(m.command.targetId);
      return attack === undefined || defence === undefined || attack >= defence;
    }
    return true;
  });
}

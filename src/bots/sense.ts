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

const declines = (m: Pick<Move, 'command'>) =>
  m.command.type === 'resolvePrompt' && (m.command.selectedIds ?? []).every((id) => id === 'skip');

/** The five choices no level makes, each named for a replay review to say which one a move made. */
export type SenseRule =
  | 'attack-into-stronger'
  | 'counter-on-failing-attack'
  | 'block-on-failing-attack'
  | 'trigger-skipped'
  | 'turn-end-with-play'
  | 'block-declined';

/**
 * The rule that applies at this decision and the moves it keeps, or null
 * when none takes any move off the list. A pick of cards is judged by its
 * command as a listed move would be.
 */
function ruleAt(
  state: MatchState,
  seat: Seat,
  moves: readonly Move[],
): { keeps: (m: Pick<Move, 'command'>) => boolean; rule: (m: Pick<Move, 'command'>) => SenseRule } | null {
  const prompt = state.promptQueue.find((p) => p.status === 'pending' && p.seat === seat);
  const intent = prompt?.resolutionContext?.intent;
  if (prompt && intent === 'lifeTrigger') {
    return {
      keeps: (m) => m.command.type === 'resolvePrompt' && m.command.optionId === 'activate',
      rule: () => 'trigger-skipped',
    };
  }
  if (prompt && (intent === 'battleCounter' || intent === 'battleBlocker')) {
    const hits = battleHits(state);
    if (hits === null) return null;
    // A counter or a block only matters against an attack that would hit.
    if (!hits) return { keeps: declines, rule: () => (intent === 'battleBlocker' ? 'block-on-failing-attack' : 'counter-on-failing-attack') };
    return intent === 'battleBlocker' ? { keeps: (m) => !declines(m), rule: () => 'block-declined' } : null;
  }
  if (prompt) return null;
  const power = powers(state);
  const plays = moves.some((m) => m.command.type === 'playCard');
  return {
    keeps: (m) => {
      if (m.command.type === 'endTurn') return !plays;
      if (m.command.type === 'declareAttack') {
        const attack = power.get(m.command.attackerId);
        const defence = power.get(m.command.targetId);
        return attack === undefined || defence === undefined || attack >= defence;
      }
      return true;
    },
    rule: (m) => (m.command.type === 'endTurn' ? 'turn-end-with-play' : 'attack-into-stronger'),
  };
}

/**
 * The moves left once the rules above are applied, read from a state filled
 * in from the seat's view: every power they compare is one the seat can see.
 * A rule that would leave nothing leaves the moves as they were.
 */
export function sensibleMoves(state: MatchState, seat: Seat, moves: readonly Move[]): Move[] {
  const rule = ruleAt(state, seat, moves);
  const kept = rule ? moves.filter(rule.keeps) : [];
  return kept.length > 0 ? kept : [...moves];
}

/**
 * The rule a command breaks among these moves, read as sensibleMoves reads
 * them, or null when it breaks none or the rule would leave no move.
 */
export function ruleMiss(state: MatchState, seat: Seat, moves: readonly Move[], command: Move['command']): SenseRule | null {
  const rule = ruleAt(state, seat, moves);
  if (!rule || !moves.some(rule.keeps) || rule.keeps({ command })) return null;
  return rule.rule({ command });
}

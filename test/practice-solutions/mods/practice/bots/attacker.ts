// Rung 3: plays out its hand, puts its DON!! on the Leader and attacks the
// Leader with everything that can.
import { defineBot, type Move } from '@sandpiece/mod-api';

export function attackFirst(moves: Move[]): Move {
  const of = (type: string) => moves.filter((m) => m.command.type === type);
  const attacks = of('declareAttack');
  return (
    of('playCard')[0] ??
    of('attachDon').find((m) => /leader/i.test(m.label)) ??
    attacks.find((m) => m.label.endsWith('at the Leader')) ??
    attacks[0] ??
    moves.find((m) => m.command.type !== 'endTurn' && m.command.type !== 'activateEffect') ??
    moves[0]!
  );
}

export default defineBot({
  id: 'attacker',
  name: 'Attacker',
  description: 'Plays its cards, then attacks the Leader with everything.',
  choose: ({ moves }) => attackFirst(moves),
});

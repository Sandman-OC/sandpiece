// A bot that keeps no secrets: it plays its cards, gives its DON!! to the
// Leader and attacks the Leader with everything it can. It looks at nothing
// but the moves it is offered, which makes it a good first opponent.
import { defineBot, type Move } from '@sandpiece/mod-api';

function attackFirst(moves: Move[]): Move {
  const of = (type: string) => moves.filter((m) => m.command.type === type);
  const attacks = of('declareAttack');
  return (
    of('playCard')[0] ??
    of('attachDon').find((m) => /leader/i.test(m.label)) ??
    attacks.find((m) => m.label.endsWith('at the Leader')) ??
    attacks[0] ??
    // Effects to activate are left alone: some cost more than they give.
    moves.find((m) => m.command.type !== 'endTurn' && m.command.type !== 'activateEffect') ??
    moves[0]!
  );
}

export default defineBot({
  id: 'attack-first',
  name: 'Attack first',
  description: 'Plays its cards, then attacks the Leader with everything it can.',
  choose: ({ moves }) => attackFirst(moves),
});

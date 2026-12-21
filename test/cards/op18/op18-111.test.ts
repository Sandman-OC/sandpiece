// OP18-111 Momonga, Character. What its printed text promises: it has Rush, so it can
// attack the turn it is played.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const MOMONGA = 'OP18-111';
const URASHIMA = 'OP01-092'; // cost 7, no effect

test('OP18-111 attacks the turn it is played, where a Character without Rush cannot', () => {
  const engine = OnePieceTestEngine.create({ hand: [MOMONGA, URASHIMA], activeDon: 14 }, {});
  engine.play(MOMONGA, 'south');
  engine.play(URASHIMA, 'south');

  const refused = engine.expectFailure({
    type: 'declareAttack',
    seat: 'south',
    attackerId: engine.findCardInZone('south', 'character', URASHIMA),
    targetId: engine.leader('north'),
  });
  assert.equal(refused.accepted, false);

  engine.attack(MOMONGA, engine.leader('north'), 'south');
  assert.equal(engine.getView('south').players.north.lifeCount, 3);
});

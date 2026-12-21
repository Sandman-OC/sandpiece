// ST38-009 Mr.1(Daz.Bonez), Character. What its printed text promises:
// - it has Rush while its player has 10 or more cards in their trash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const MR1 = 'ST38-009';

function playMr1(trash: number) {
  const engine = OnePieceTestEngine.create({ hand: [MR1], trash, activeDon: 5 }, {});
  engine.playCard(MR1, 'south');
  return { engine, mr1: engine.findCardInZone('south', 'character', MR1) };
}

test('ST38-009 can attack the turn it is played with 10 cards in the trash', () => {
  const { engine, mr1 } = playMr1(10);
  const lifeBefore = engine.getView('south').players.north.lifeCount;

  engine.declareAttack(mr1, engine.leader('north'), 'south');

  assert.equal(engine.getView('south').players.north.lifeCount, lifeBefore - 1);
});

test('ST38-009 cannot attack the turn it is played with 9 cards in the trash', () => {
  const { engine, mr1 } = playMr1(9);

  const attack = engine.expectFailure({ type: 'declareAttack', seat: 'south', attackerId: mr1, targetId: engine.leader('north') });
  assert.equal(attack.accepted, false);
});

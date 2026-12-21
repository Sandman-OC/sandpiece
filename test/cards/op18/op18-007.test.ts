// OP18-007 Smoker, 5000 power. What its printed text promises: while its
// player's Leader has the Navy type, it has Banish and +1000 power.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const SMOKER = 'OP18-007';
const NAVY_LEADER = 'ST06-001'; // Sakazuki, Navy
const OTHER_LEADER = 'OP13-001'; // Monkey.D.Luffy, not Navy

function attack(leaderCardId: string) {
  const engine = OnePieceTestEngine.create({ leaderCardId, character: [SMOKER] }, { life: 4 });
  const smoker = engine.findCardInZone('south', 'character', SMOKER);
  const power = engine.getView('south').players.south.characters.find((c) => c?.instanceId === smoker)?.power;
  const north = () => engine.getView('north').players.north;
  const before = { hand: north().hand.length, trash: north().trash.length, life: north().lifeCount };
  engine.declareAttack(smoker, engine.leader('north'), 'south');
  return { power, before, after: { hand: north().hand.length, trash: north().trash.length, life: north().lifeCount } };
}

test('OP18-007 has 6000 power and Banish under a Navy Leader', () => {
  const { power, before, after } = attack(NAVY_LEADER);
  assert.equal(power, 6000);
  assert.equal(after.life, before.life - 1);
  assert.equal(after.hand, before.hand, 'the Life card does not go to hand');
  assert.equal(after.trash, before.trash + 1, 'the Life card is trashed');
});

test('OP18-007 has neither under a Leader without the Navy type', () => {
  const { power, before, after } = attack(OTHER_LEADER);
  assert.equal(power, 5000);
  assert.equal(after.hand, before.hand + 1, 'the Life card goes to hand');
});

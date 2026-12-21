// OP18-006 Koza, 4000 power. What its printed text promises: while its player
// has a Nefeltari Vivi, it has Rush and +1000 power.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const KOZA = 'OP18-006';
const VIVI = 'ST01-009'; // Nefeltari Vivi, no effect
const COBRA = 'OP13-011'; // another Alabasta Character, no effect

function setup(other: string) {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: KOZA, playedOnTurn: 1 }, other] }, {});
  const koza = engine.findCardInZone('south', 'character', KOZA);
  const power = engine.getView('south').players.south.characters.find((c) => c?.instanceId === koza)?.power;
  return { engine, koza, power };
}

test('OP18-006 has Rush and 5000 power while its player has Nefeltari Vivi', () => {
  const { engine, koza, power } = setup(VIVI);
  assert.equal(power, 5000);
  const lifeBefore = engine.getView('south').players.north.lifeCount;
  engine.declareAttack(koza, engine.leader('north'), 'south');
  assert.equal(engine.getView('south').players.north.lifeCount, lifeBefore - 1, 'attacks the turn it is played');
});

test('OP18-006 has neither without Nefeltari Vivi', () => {
  const { engine, koza, power } = setup(COBRA);
  assert.equal(power, 4000);
  const refused = engine.expectFailure({ type: 'declareAttack', seat: 'south', attackerId: koza, targetId: engine.leader('north') });
  assert.equal(refused.accepted, false);
});

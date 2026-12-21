// ST37-003 Sanji, Character. What its printed text promises:
// - when played, if its player's Leader has the Alabasta type, they may K.O.
//   one opposing Character of base power 4000 or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const SANJI = 'ST37-003';
const ALABASTA_LEADER = 'ST37-001';
const OTHER_LEADER = 'OP13-001'; // Supernovas / Straw Hat Crew, not Alabasta
const HEAT = 'ST02-011'; // base power 4000, no effect
const ROBIN = 'ST01-008'; // base power 5000, no effect

function setup(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, hand: [SANJI], activeDon: 2 },
    { character: [HEAT, ROBIN] },
  );
  return {
    engine,
    heat: engine.findCardInZone('north', 'character', HEAT),
    robin: engine.findCardInZone('north', 'character', ROBIN),
  };
}

test('ST37-003 K.O.s an opposing Character of base power 4000 or less under an Alabasta Leader', () => {
  const { engine, heat, robin } = setup(ALABASTA_LEADER);

  engine.playCard(SANJI, 'south');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [heat], 'the 5000-power Character is not offered');
  engine.asSouth().chooseTargets(heat);

  const north = engine.getView('south').players.north;
  assert.ok(north.trash.some((c) => c.instanceId === heat), 'the 4000-power Character is K.O.d');
  assert.ok(north.characters.some((c) => c?.instanceId === robin));
});

test('ST37-003 does nothing when played under a Leader without the Alabasta type', () => {
  const { engine } = setup(OTHER_LEADER);

  engine.playCard(SANJI, 'south');

  assert.equal(engine.hasPendingChoice('south'), false, 'no target is asked for');
  assert.equal(engine.getView('south').players.north.characters.filter(Boolean).length, 2);
  assert.ok(engine.getView('south').players.south.characters.some((c) => c?.cardId === SANJI), 'Sanji is still played');
});

// ST37-005 Nami, Character. What its printed text promises:
// - as an Activate: Main, its player may trash it; then, if their Leader has
//   the Alabasta type, one opposing Character gets -2000 power for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const NAMI = 'ST37-005';
const ALABASTA_LEADER = 'ST37-001';
const OTHER_LEADER = 'OP13-001'; // not Alabasta
const ROBIN = 'ST01-008'; // 5000 power, no effect

function setup(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, character: [{ cardId: NAMI, playedOnTurn: 0 }] },
    { character: [ROBIN] },
  );
  return { engine, nami: engine.findCardInZone('south', 'character', NAMI), robin: engine.findCardInZone('north', 'character', ROBIN) };
}

function powerOf(engine: OnePieceTestEngine, instanceId: string) {
  return engine.getView('south').players.north.characters.find((c) => c?.instanceId === instanceId)?.power;
}

test('ST37-005 trashes itself to give an opposing Character -2000 power this turn under an Alabasta Leader', () => {
  const { engine, nami, robin } = setup(ALABASTA_LEADER);

  engine.activateMain(nami, 'south');
  engine.asSouth().chooseTargets(robin);

  assert.ok(engine.getView('south').players.south.trash.some((c) => c.instanceId === nami), 'Nami is trashed');
  assert.equal(powerOf(engine, robin), 3000);

  engine.endTurn('south');
  assert.equal(powerOf(engine, robin), 5000, 'the -2000 ends with the turn');
});

test('ST37-005 still trashes itself under another Leader but lowers no power', () => {
  const { engine, nami, robin } = setup(OTHER_LEADER);

  engine.activateMain(nami, 'south');
  engine.acceptLeadingOptional('south');

  assert.ok(engine.getView('south').players.south.trash.some((c) => c.instanceId === nami), 'Nami is trashed');
  assert.equal(engine.hasPendingChoice('south'), false, 'no target is asked for');
  assert.equal(powerOf(engine, robin), 5000);
});

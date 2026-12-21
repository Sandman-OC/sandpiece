// ST37-017, Event. What its printed text promises:
// - Main: while every Character its player has is of the Alabasta type, they
//   may trash one opposing Character of base power 10000 or less;
// - Trigger: one opposing Leader or Character gets -3000 power for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const EVENT = 'ST37-017';
const KAROO = 'ST01-003'; // Alabasta type, no effect
const BEPO = 'ST02-012'; // not Alabasta, no effect
const ACCINO = 'EB02-004'; // base power 10000, no effect
const BIG_LUFFY = 'P-041'; // base power 12000, no effect

function playMain(character: string) {
  const engine = OnePieceTestEngine.create(
    { character: [character], hand: [EVENT], activeDon: 6 },
    { character: [ACCINO, BIG_LUFFY] },
  );
  engine.playCard(EVENT, 'south');
  return {
    engine,
    accino: engine.findCardInZone('north', 'character', ACCINO),
    bigLuffy: engine.findCardInZone('north', 'character', BIG_LUFFY),
  };
}

test('ST37-017 trashes an opposing Character of base power 10000 or less while only Alabasta Characters are out', () => {
  const { engine, accino, bigLuffy } = playMain(KAROO);

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [accino], 'the 12000-power Character is not offered');
  engine.asSouth().chooseTargets(accino);

  const north = engine.getState().players.north;
  assert.ok(north.trash.includes(accino), 'the 10000-power Character is trashed');
  assert.ok(north.characterArea.includes(bigLuffy));
});

test('ST37-017 trashes nothing while a Character without the Alabasta type is out', () => {
  const { engine } = playMain(BEPO);

  assert.equal(engine.hasPendingChoice('south'), false, 'no target is asked for');
  assert.equal(engine.getState().players.north.characterArea.filter(Boolean).length, 2);
});

test('ST37-017 gives the attacking Leader -3000 for the turn from its Trigger', () => {
  const engine = OnePieceTestEngine.create({}, { life: [EVENT, KAROO] });

  engine.asSouth().attack(engine.leader('south'), engine.leader('north'));
  engine.asNorth().activateLifeTrigger();
  engine.asNorth().chooseTargets(engine.leader('south'));

  assert.equal(engine.getView('south').players.south.leader.power, 2000);
  engine.endTurn('south');
  assert.equal(engine.getView('south').players.south.leader.power, 5000, 'the -3000 ends with the turn');
});

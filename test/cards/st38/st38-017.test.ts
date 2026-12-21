// ST38-017, Event. What its printed text promises:
// - Main: its player may K.O. one opposing Character of cost 5 or less, then
//   may K.O. one of their own Baroque Works Characters;
// - Trigger: the Main effect runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const EVENT = 'ST38-017';
const WEDNESDAY = 'ST38-002'; // Baroque Works, cost 5, no effect
const ROBIN = 'ST01-008'; // Straw Hat Crew, cost 3, no effect
const FRANKY = 'ST01-010'; // cost 4, no effect
const ZORO = 'ST14-013'; // cost 6, no effect

function targets(engine: OnePieceTestEngine, seat: 'south' | 'north') {
  const pick = engine.pendingDecision('effectTargetSelection', seat).steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  return pick.candidates.map((c) => c.ref.id);
}

test('ST38-017 K.O.s an opposing Character of cost 5 or less, then one of its own Baroque Works Characters', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [EVENT], character: [WEDNESDAY, ROBIN], activeDon: 5 },
    { character: [FRANKY, ZORO] },
  );
  const wednesday = engine.findCardInZone('south', 'character', WEDNESDAY);
  const robin = engine.findCardInZone('south', 'character', ROBIN);
  const franky = engine.findCardInZone('north', 'character', FRANKY);
  const zoro = engine.findCardInZone('north', 'character', ZORO);

  engine.playCard(EVENT, 'south');
  assert.deepEqual(targets(engine, 'south'), [franky], 'the cost 6 Zoro is not offered');
  engine.asSouth().chooseTargets(franky);
  assert.deepEqual(targets(engine, 'south'), [wednesday], 'only the Baroque Works Character of its own is offered');
  engine.asSouth().chooseTargets(wednesday);

  assert.ok(engine.getState().players.north.trash.includes(franky));
  assert.ok(engine.getState().players.north.characterArea.includes(zoro));
  assert.ok(engine.getState().players.south.trash.includes(wednesday));
  assert.ok(engine.getState().players.south.characterArea.includes(robin));
});

test('ST38-017 runs the same effect from its Trigger', () => {
  const engine = OnePieceTestEngine.create(
    { character: [FRANKY] },
    { character: [WEDNESDAY], life: [EVENT, ROBIN] },
  );
  const franky = engine.findCardInZone('south', 'character', FRANKY);
  const wednesday = engine.findCardInZone('north', 'character', WEDNESDAY);

  engine.asSouth().attack(engine.leader('south'), engine.leader('north'));
  engine.asNorth().activateLifeTrigger();
  assert.deepEqual(targets(engine, 'north'), [franky]);
  engine.asNorth().chooseTargets(franky);
  assert.deepEqual(targets(engine, 'north'), [wednesday]);
  engine.asNorth().chooseTargets(wednesday);

  assert.ok(engine.getState().players.south.trash.includes(franky));
  assert.ok(engine.getState().players.north.trash.includes(wednesday));
});

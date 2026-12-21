// ST37-015, Event. What its printed text promises:
// - Counter: while every Character its player has is of the Alabasta type, their
//   Leader or one of their Characters gets +4000 power for the battle;
// - Trigger: its player may trash one opposing Character of 5000 power or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const EVENT = 'ST37-015';
const KAROO = 'ST01-003'; // Alabasta type, no effect
const BEPO = 'ST02-012'; // not Alabasta, no effect
const ROBIN = 'ST01-008'; // 5000 power, no effect
const FRANKY = 'ST01-010'; // 6000 power, no effect

function counterAgainstLeaderAttack(character: string) {
  const engine = OnePieceTestEngine.create(
    { character: [character], hand: [EVENT], activeDon: 1 },
    { activeDon: 3 },
  );
  const lifeBefore = engine.getView('south').players.south.lifeCount;
  engine.endTurn('south');
  // 3 DON!! make the attacking Leader 8000: +4000 holds it off, +3000 would not.
  engine.attachDon(engine.leader('north'), 3, 'north');
  engine.asNorth().attack(engine.leader('north'), engine.leader('south'));
  engine.asSouth().chooseCounter(EVENT);
  return { engine, lifeBefore };
}

test('ST37-015 gives the Leader +4000 for the battle when only Alabasta Characters are out', () => {
  const { engine, lifeBefore } = counterAgainstLeaderAttack(KAROO);

  engine.asSouth().chooseTargets(engine.leader('south'));

  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, lifeBefore, '9000 power holds off the 8000-power attack');
  assert.equal(south.leader.power, 5000, 'the boost ends with the battle');
  assert.ok(south.trash.some((c) => c.cardId === EVENT));
});

test('ST37-015 gives no power while a Character without the Alabasta type is out', () => {
  const { engine, lifeBefore } = counterAgainstLeaderAttack(BEPO);

  assert.equal(
    engine.getState().promptQueue.some((p) => p.status === 'pending' && p.resolutionContext?.intent === 'effectTargetSelection'),
    false,
    'no Leader or Character is offered the boost',
  );
  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore - 1);
});

test('ST37-015 trashes an opposing Character of 5000 power or less from its Trigger', () => {
  const engine = OnePieceTestEngine.create(
    { character: [ROBIN, FRANKY] },
    { life: [EVENT, KAROO] },
  );
  const robin = engine.findCardInZone('south', 'character', ROBIN);
  const franky = engine.findCardInZone('south', 'character', FRANKY);

  engine.asSouth().attack(engine.leader('south'), engine.leader('north'));
  engine.asNorth().activateLifeTrigger();
  const pick = engine.pendingDecision('effectTargetSelection', 'north').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [robin], 'the 6000-power Character is not offered');
  engine.asNorth().chooseTargets(robin);

  const south = engine.getState().players.south;
  assert.ok(south.trash.includes(robin), 'Robin is trashed');
  assert.ok(south.characterArea.includes(franky));
});

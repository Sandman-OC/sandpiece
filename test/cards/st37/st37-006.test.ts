// ST37-006 Portgas.D.Ace, Character. What its printed text promises:
// - Blocker;
// - when played, one opposing Character gets -3000 power for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const ACE = 'ST37-006';
const ROBIN = 'ST01-008'; // 5000 power, no effect
const FRANKY = 'ST01-010'; // 6000 power, no effect

function northPower(engine: OnePieceTestEngine, instanceId: string) {
  return engine.getView('south').players.north.characters.find((c) => c?.instanceId === instanceId)?.power;
}

test('ST37-006 gives one opposing Character -3000 power until the end of the turn when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [ACE], activeDon: 8 }, { character: [ROBIN, FRANKY] });
  const robin = engine.findCardInZone('north', 'character', ROBIN);
  const franky = engine.findCardInZone('north', 'character', FRANKY);

  engine.playCard(ACE, 'south');
  const pick = engine.pendingDecision('effectTargetSelection', 'south');
  assert.equal(pick.steps[0]?.kind === 'selectEntity' && pick.steps[0].candidates.length, 2);
  engine.asSouth().chooseTargets(robin);

  assert.equal(northPower(engine, robin), 2000);
  assert.equal(northPower(engine, franky), 6000, 'only one Character is lowered');
  engine.endTurn('south');
  assert.equal(northPower(engine, robin), 5000, 'the -3000 ends with the turn');
});

test('ST37-006 can block an attack on its Leader', () => {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: ACE, playedOnTurn: 0 }] }, { activeDon: 2 });
  const ace = engine.findCardInZone('south', 'character', ACE);
  const lifeBefore = engine.getView('south').players.south.lifeCount;

  engine.endTurn('south');
  engine.asNorth().attack(engine.leader('north'), engine.leader('south'));
  engine.asSouth().chooseBlocker(ACE);

  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, lifeBefore, 'the Leader takes no damage');
  assert.equal(south.characters.find((c) => c?.instanceId === ace)?.rested, true, 'Ace rested to block and stays on the field');
});

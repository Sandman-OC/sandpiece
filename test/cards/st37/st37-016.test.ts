// ST37-016, Event. What its printed text promises:
// - Main: if its player's Leader has the Alabasta type, they may K.O. one
//   opposing Character of base power 3000 or less;
// - Counter: their Leader gets +3000 power for the battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const EVENT = 'ST37-016';
const ALABASTA_LEADER = 'ST37-001';
const OTHER_LEADER = 'OP13-001'; // not Alabasta
const BEPO = 'ST02-012'; // base power 3000, no effect
const HEAT = 'ST02-011'; // base power 4000, no effect

function playMain(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, hand: [EVENT], activeDon: 1 },
    { character: [BEPO, HEAT] },
  );
  engine.playCard(EVENT, 'south');
  return { engine, bepo: engine.findCardInZone('north', 'character', BEPO), heat: engine.findCardInZone('north', 'character', HEAT) };
}

test('ST37-016 K.O.s an opposing Character of base power 3000 or less under an Alabasta Leader', () => {
  const { engine, bepo, heat } = playMain(ALABASTA_LEADER);

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [bepo], 'the 4000-power Character is not offered');
  engine.asSouth().chooseTargets(bepo);

  const north = engine.getState().players.north;
  assert.ok(north.trash.includes(bepo), 'the 3000-power Character is K.O.d');
  assert.ok(north.characterArea.includes(heat));
});

test('ST37-016 K.O.s nothing under a Leader without the Alabasta type', () => {
  const { engine } = playMain(OTHER_LEADER);

  assert.equal(engine.hasPendingChoice('south'), false, 'no target is asked for');
  assert.equal(engine.getState().players.north.characterArea.filter(Boolean).length, 2);
  assert.ok(engine.getState().players.south.trash.length === 1, 'the Event is used');
});

test('ST37-016 gives the Leader +3000 for the battle as a Counter', () => {
  const engine = OnePieceTestEngine.create({ hand: [EVENT], activeDon: 1 }, { activeDon: 2 });
  const lifeBefore = engine.getView('south').players.south.lifeCount;

  engine.endTurn('south');
  // 2 DON!! make the attacking Leader 7000: +3000 holds it off, +2000 would not.
  engine.attachDon(engine.leader('north'), 2, 'north');
  engine.asNorth().attack(engine.leader('north'), engine.leader('south'));
  engine.asSouth().chooseCounter(EVENT);

  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore, '8000 power holds off the 7000-power attack');
});

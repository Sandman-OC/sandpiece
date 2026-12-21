// ST38-015, Event. What its printed text promises:
// - Main: if its player's Leader's types include Baroque Works, they may send
//   one Character of cost 2 or less, on either side, to its owner's hand or to
//   the bottom of its owner's deck;
// - Counter: their Leader gets +3000 power for the battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const EVENT = 'ST38-015';
const BAROQUE_LEADER = 'ST38-001';
const OTHER_LEADER = 'OP13-001'; // not Baroque Works
const HEAT = 'ST02-011'; // cost 2, no effect
const ROBIN = 'ST01-008'; // cost 3, no effect

function playMain(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, hand: [EVENT], activeDon: 1 },
    { character: [HEAT, ROBIN], deck: 5 },
  );
  engine.playCard(EVENT, 'south');
  return { engine, heat: engine.findCardInZone('north', 'character', HEAT), robin: engine.findCardInZone('north', 'character', ROBIN) };
}

function offered(engine: OnePieceTestEngine) {
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  return pick.candidates.map((c) => c.ref.id);
}

test('ST38-015 returns a Character of cost 2 or less to its owner hand under a Baroque Works Leader', () => {
  const { engine, heat, robin } = playMain(BAROQUE_LEADER);

  engine.resolveDecision('effectActionChoice', { optionId: '0' }, 'south');
  assert.deepEqual(offered(engine), [heat], 'the cost 3 Robin is not offered');
  engine.asSouth().chooseTargets(heat);

  const north = engine.getState().players.north;
  assert.ok(north.hand.includes(heat));
  assert.ok(north.characterArea.includes(robin));
});

test('ST38-015 can instead put the Character at the bottom of its owner deck', () => {
  const { engine, heat } = playMain(BAROQUE_LEADER);

  engine.resolveDecision('effectActionChoice', { optionId: '1' }, 'south');
  assert.deepEqual(offered(engine), [heat], 'the cost 3 Robin is not offered');
  engine.asSouth().chooseTargets(heat);

  assert.equal(engine.getState().players.north.deck.at(-1), heat);
});

test('ST38-015 moves nothing under a Leader without the Baroque Works type', () => {
  const { engine } = playMain(OTHER_LEADER);

  assert.equal(engine.hasPendingChoice('south'), false, 'nothing is asked for');
  assert.equal(engine.getState().players.north.characterArea.filter(Boolean).length, 2);
});

test('ST38-015 gives the Leader +3000 for the battle as a Counter', () => {
  const engine = OnePieceTestEngine.create({ hand: [EVENT], activeDon: 1 }, { activeDon: 2 });
  const lifeBefore = engine.getView('south').players.south.lifeCount;

  engine.endTurn('south');
  // 2 DON!! make the attacking Leader 7000: +3000 holds it off, +2000 would not.
  engine.attachDon(engine.leader('north'), 2, 'north');
  engine.asNorth().attack(engine.leader('north'), engine.leader('south'));
  engine.asSouth().chooseCounter(EVENT);

  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore, '8000 power holds off the 7000-power attack');
});

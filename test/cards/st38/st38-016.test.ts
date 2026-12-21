// ST38-016, Event. What its printed text promises:
// - Main: its player may rest 1 DON!! to add a Baroque Works card from their trash to hand;
// - Counter: with 10 or more cards in their trash, their Leader or one of their
//   Characters gets +4000 power for the battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const EVENT = 'ST38-016';
const WEDNESDAY = 'ST38-002'; // Baroque Works, no effect
const ROBIN = 'ST01-008'; // Straw Hat Crew, no effect

test('ST38-016 rests a DON!! to add a Baroque Works card from the trash to hand', () => {
  const engine = OnePieceTestEngine.create({ hand: [EVENT], trash: [ROBIN, WEDNESDAY], activeDon: 2 }, {});
  const wednesday = engine.findCardInZone('south', 'trash', WEDNESDAY);
  const robin = engine.findCardInZone('south', 'trash', ROBIN);

  engine.playCard(EVENT, 'south');
  engine.acceptLeadingOptional('south');
  assert.equal(engine.getState().players.south.activeDon, 0, 'one DON!! pays for the Event, one is rested for the effect');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  const offered = pick.candidates.map((c) => c.ref.id);
  assert.ok(offered.includes(wednesday));
  assert.ok(!offered.includes(robin), 'the Straw Hat Crew Robin is not offered');
  engine.asSouth().chooseTargets(wednesday);

  assert.ok(engine.getState().players.south.hand.includes(wednesday));
});

function counterWithTrash(trash: number) {
  const engine = OnePieceTestEngine.create({ hand: [EVENT], trash, activeDon: 1 }, { activeDon: 3 });
  const lifeBefore = engine.getView('south').players.south.lifeCount;
  engine.endTurn('south');
  // 3 DON!! make the attacking Leader 8000: +4000 holds it off, +3000 would not.
  engine.attachDon(engine.leader('north'), 3, 'north');
  engine.asNorth().attack(engine.leader('north'), engine.leader('south'));
  engine.asSouth().chooseCounter(EVENT);
  return { engine, lifeBefore };
}

test('ST38-016 gives the Leader +4000 for the battle as a Counter with 10 cards in the trash', () => {
  const { engine, lifeBefore } = counterWithTrash(10);

  engine.asSouth().chooseTargets(engine.leader('south'));

  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore, '9000 power holds off the 8000-power attack');
});

// The engine trashes an Event as it is activated, so the Event itself may count
// toward the 10; 8 beforehand stays short either way.
test('ST38-016 gives no power as a Counter with 8 cards in the trash beforehand', () => {
  const { engine, lifeBefore } = counterWithTrash(8);

  assert.equal(engine.hasPendingChoice('south'), false, 'no Leader or Character is offered the boost');
  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore - 1);
});

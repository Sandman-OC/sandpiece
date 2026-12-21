// ST38-013 Mr.5(Gem), Character. What its printed text promises:
// - when played, if its player's Leader's types include Baroque Works and the
//   opponent has 2 or more Characters of base cost 4 or more, they may K.O. one
//   opposing Character of cost 5 or less;
// - when K.O.d, if the opponent holds 6 or more cards, the opponent trashes 2.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const MR5 = 'ST38-013';
const BAROQUE_LEADER = 'ST38-001';
const OTHER_LEADER = 'OP13-001'; // not Baroque Works
const FRANKY = 'ST01-010'; // cost 4, no effect
const ZORO = 'ST14-013'; // cost 6, no effect
const BEPO = 'ST02-012'; // cost 1, no effect

function playMr5(leaderCardId: string, opposing: string[]) {
  const engine = OnePieceTestEngine.create({ leaderCardId, hand: [MR5], activeDon: 6 }, { character: opposing });
  engine.playCard(MR5, 'south');
  return engine;
}

test('ST38-013 K.O.s an opposing Character of cost 5 or less when the opponent has 2 of base cost 4 or more', () => {
  const engine = playMr5(BAROQUE_LEADER, [FRANKY, ZORO]);
  const franky = engine.findCardInZone('north', 'character', FRANKY);
  const zoro = engine.findCardInZone('north', 'character', ZORO);

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [franky], 'the cost 6 Zoro is not offered');
  engine.asSouth().chooseTargets(franky);

  const north = engine.getState().players.north;
  assert.ok(north.trash.includes(franky));
  assert.ok(north.characterArea.includes(zoro));
});

test('ST38-013 K.O.s nothing when the opponent has only 1 Character of base cost 4 or more', () => {
  const engine = playMr5(BAROQUE_LEADER, [FRANKY, BEPO]);

  assert.equal(engine.hasPendingChoice('south'), false, 'no target is asked for');
  assert.equal(engine.getState().players.north.characterArea.filter(Boolean).length, 2);
});

test('ST38-013 K.O.s nothing under a Leader without the Baroque Works type', () => {
  const engine = playMr5(OTHER_LEADER, [FRANKY, ZORO]);

  assert.equal(engine.hasPendingChoice('south'), false, 'no target is asked for');
  assert.equal(engine.getState().players.north.characterArea.filter(Boolean).length, 2);
});

function koMr5(northHand: number) {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: MR5, playedOnTurn: 0, rested: true }] },
    { hand: northHand, deck: 10, activeDon: 2 },
  );
  const mr5 = engine.findCardInZone('south', 'character', MR5);
  engine.endTurn('south');
  engine.attachDon(engine.leader('north'), 2, 'north');
  // North drew 1 for the turn; the attack needs 7000 power to K.O. Mr.5.
  engine.asNorth().attack(engine.leader('north'), mr5);
  assert.ok(engine.getState().players.south.trash.includes(mr5), 'Mr.5 is K.O.d');
  return engine;
}

test('ST38-013 makes an opponent holding 6 cards trash 2 when K.O.d', () => {
  const engine = koMr5(5);
  assert.equal(engine.getState().players.north.hand.length, 6);

  const discard = engine.pendingDecision('effectTrashFromHandSelection', 'north').steps[0];
  if (discard?.kind !== 'selectEntity') assert.fail(`expected north to pick, got ${discard?.kind}`);
  engine.resolveDecision('effectTrashFromHandSelection', { selectedIds: discard.candidates.slice(0, 2).map((c) => c.ref.id) }, 'north');

  assert.equal(engine.getState().players.north.hand.length, 4);
  assert.equal(engine.getState().players.north.trash.length, 2);
});

test('ST38-013 leaves an opponent holding 5 cards alone when K.O.d', () => {
  const engine = koMr5(4);

  assert.equal(engine.hasPendingChoice('north'), false);
  assert.equal(engine.getState().players.north.hand.length, 5);
});

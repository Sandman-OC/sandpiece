// OP18-100 Kalifa, Character. What its printed text promises:
// - when played, its player draws a card, then may put a card whose type includes CP
//   from hand face-up on the top or bottom of their Life;
// - [Trigger] if its owner's Leader's type includes CP, they draw a card and may rest
//   the opposing Leader or one opposing Character.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const KALIFA = 'OP18-100';
const LUCCI_LEADER = 'OP07-079'; // CP0 Leader
const NERO = 'OP03-087'; // CP9 Character, no effect
const KAROO = 'ST01-003'; // untyped
const VIVI = 'ST01-009'; // untyped
const FRANKY = 'ST01-010';

test('OP18-100 draws, then puts a CP card from hand face-up on top of Life', () => {
  const engine = OnePieceTestEngine.create({ hand: [KALIFA, KAROO], deck: [NERO, VIVI], activeDon: 6 }, {});
  engine.play(KALIFA, 'south');

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const nero = engine.findCardInZone('south', 'hand', NERO);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [nero], 'the drawn CP card is offered, Karoo is not');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [nero] }, 'south');
  engine.resolveDecision('effectLifePosition', { optionId: 'top' }, 'south');

  const state = engine.getState();
  const top = state.cards[state.players.south.life[0]!]!;
  assert.equal(top.cardId, NERO, 'placed on top');
  assert.equal(top.faceUp, true, 'face-up');
  assert.equal(state.players.south.life.length, 5);
  assert.deepEqual(engine.getView('south').players.south.hand.map((c) => c.cardId), [KAROO]);
  assert.equal(engine.getView('south').players.south.deckCount, 1, 'one card drawn');
});

function triggerKalifa(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
    { leaderCardId, life: [KALIFA, KAROO], deck: [VIVI, KAROO] },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');
  return engine;
}

test('OP18-100 [Trigger] draws and rests the opposing Leader', () => {
  const engine = triggerKalifa(LUCCI_LEADER);
  const pick = engine.pendingDecision('effectTargetSelection', 'north').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const southLeader = engine.leader('south');
  assert.ok(pick.candidates.some((c) => c.ref.id === southLeader), 'the Leader may be chosen');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [southLeader] }, 'north');

  assert.equal(engine.getView('south').players.south.leader.rested, true);
  assert.deepEqual(engine.getView('north').players.north.hand.map((c) => c.cardId), [VIVI]);
});

test('OP18-100 [Trigger] does nothing for a Leader whose type has no CP', () => {
  const engine = triggerKalifa('OP13-001');
  assert.equal(engine.hasPendingChoice('north'), false);
  assert.equal(engine.getView('north').players.north.hand.length, 0, 'no card drawn');
  assert.equal(engine.getView('south').players.south.leader.rested, false);
});

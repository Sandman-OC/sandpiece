// OP18-105 Spandam, Character. What its printed text promises:
// - [Trigger] if its owner's Leader's type includes CP, they may pick a card from hand
//   whose type includes CP, other than a Spandam, show it, and use that card's [Trigger]
//   effect.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const SPANDAM = 'OP18-105';
const BLUENO = 'OP18-110'; // CP9; its [Trigger] draws and K.O.s a cost 2 or less Character
const KUMADORI = 'OP03-082'; // CP9, no [Trigger]
const LUCCI_LEADER = 'OP07-079'; // CP0 Leader
const KAROO = 'ST01-003';
const VIVI = 'ST01-009'; // cost 2
const FRANKY = 'ST01-010'; // cost 4

function triggerSpandam(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }, { cardId: VIVI, playedOnTurn: 0 }] },
    { leaderCardId, life: [SPANDAM, KAROO], hand: [BLUENO, SPANDAM, FRANKY, KUMADORI], deck: 5 },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  engine.resolveDecision('battleCounter', { selectedIds: [] }, 'north');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');
  return engine;
}

test('OP18-105 [Trigger] uses the [Trigger] of a CP card from hand other than Spandam', () => {
  const engine = triggerSpandam(LUCCI_LEADER);
  const pick = engine.pendingDecision('effectTargetSelection', 'north').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const blueno = engine.findCardInZone('north', 'hand', BLUENO);
  const kumadori = engine.findCardInZone('north', 'hand', KUMADORI);
  assert.deepEqual(
    new Set(pick.candidates.map((c) => c.ref.id)),
    new Set([blueno, kumadori]),
    'the other Spandam and the untyped Franky are not offered',
  );
  engine.resolveDecision('effectTargetSelection', { selectedIds: [blueno] }, 'north');

  // Blueno's own [Trigger] now runs: a draw, then a K.O. of a cost 2 or less Character.
  engine.resolveDecision('effectTargetSelection', { selectedIds: [engine.findCardInZone('south', 'character', VIVI)] }, 'north');
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === VIVI), 'Vivi was K.O.\'d');
  const north = engine.getView('north').players.north;
  assert.equal(north.deckCount, 4, 'one card drawn');
  assert.ok(north.hand.some((c) => c.cardId === BLUENO), 'Blueno stays in hand');
  assert.equal(engine.getState().capabilityHistory.length, 0);
});

test('OP18-105 [Trigger] does nothing for a Leader whose type has no CP', () => {
  const engine = triggerSpandam('OP13-001');
  assert.equal(engine.hasPendingChoice('north'), false);
  assert.equal(engine.getView('north').players.north.deckCount, 5);
});

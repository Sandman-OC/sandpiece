// OP18-101 Kumadori, Character. What its printed text promises:
// - when K.O.'d, its player may put a card whose type includes CP from hand face-up on
//   the top or bottom of their Life;
// - [Trigger] if its owner's Leader's type includes CP, they K.O. or rest one opposing
//   Character of cost 6 or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const KUMADORI = 'OP18-101';
const LUCCI_LEADER = 'OP07-079'; // CP0 Leader
const JABRA = 'OP03-085'; // CP9 Character, no effect
const KAROO = 'ST01-003'; // untyped
const FRANKY = 'ST01-010'; // cost 4
const ZORO = 'ST14-013'; // cost 6
const URASHIMA = 'OP01-092'; // cost 7, 9000 power

test('OP18-101 puts a CP card from hand face-up into Life when it is K.O.\'d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: KUMADORI, playedOnTurn: 0, rested: true }], hand: [JABRA, KAROO] },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.attack(URASHIMA, engine.findCardInZone('south', 'character', KUMADORI), 'north');
  engine.resolveDecision('battleCounter', { selectedIds: [] }, 'south');

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const jabra = engine.findCardInZone('south', 'hand', JABRA);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [jabra], 'Karoo is not offered');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [jabra] }, 'south');
  engine.resolveDecision('effectLifePosition', { optionId: 'top' }, 'south');

  const state = engine.getState();
  const top = state.cards[state.players.south.life[0]!]!;
  assert.equal(top.cardId, JABRA);
  assert.equal(top.faceUp, true);
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === KUMADORI), 'Kumadori was K.O.\'d');
});

function triggerKumadori(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    {
      character: [
        { cardId: FRANKY, playedOnTurn: 0 },
        { cardId: ZORO, playedOnTurn: 0 },
        { cardId: URASHIMA, playedOnTurn: 0 },
      ],
    },
    { leaderCardId, life: [KUMADORI, KAROO] },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');
  return engine;
}

test('OP18-101 [Trigger] K.O.s an opposing Character of cost 6 or less', () => {
  const engine = triggerKumadori(LUCCI_LEADER);
  engine.resolveDecision('effectActionChoice', { optionId: '0' }, 'north');
  const pick = engine.pendingDecision('effectTargetSelection', 'north').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const zoro = engine.findCardInZone('south', 'character', ZORO);
  const franky = engine.findCardInZone('south', 'character', FRANKY);
  assert.deepEqual(new Set(pick.candidates.map((c) => c.ref.id)), new Set([zoro, franky]), 'the cost 7 Urashima is not offered');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [zoro] }, 'north');

  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === ZORO), 'Zoro was K.O.\'d');
});

test('OP18-101 [Trigger] can rest the Character instead', () => {
  const engine = triggerKumadori(LUCCI_LEADER);
  engine.resolveDecision('effectActionChoice', { optionId: '1' }, 'north');
  const zoro = engine.findCardInZone('south', 'character', ZORO);
  engine.resolveDecision('effectTargetSelection', { selectedIds: [zoro] }, 'north');

  const view = engine.getView('south').players.south;
  assert.equal(view.characters.find((c) => c?.cardId === ZORO)?.rested, true, 'Zoro is rested, not K.O.\'d');
});

test('OP18-101 [Trigger] does nothing for a Leader whose type has no CP', () => {
  const engine = triggerKumadori('OP13-001');
  assert.equal(engine.hasPendingChoice('north'), false);
  assert.equal(engine.getView('south').players.south.characters.filter(Boolean).length, 3);
});

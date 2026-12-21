// OP18-119 Saint Shamrock, Character. What its printed text promises:
// - when K.O.'d, its player may trash a card from hand to play it again from the trash;
// - [Activate: Main] once per turn, if it was played this turn, its player may play a
//   Holy Knights of God Character of cost 6 or less from their trash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const SHAMROCK = 'OP18-119'; // 9000 power
const CERBERUS = 'OP18-085'; // Holy Knights of God, cost 1
const SOMMERS = 'OP18-088'; // Holy Knights of God, cost 6
const KAROO = 'ST01-003'; // untyped
const VIVI = 'ST01-009';
const URASHIMA = 'OP01-092'; // 9000 power

test('OP18-119 plays a Holy Knights of God Character of cost 6 or less from trash, once, on the turn it was played', () => {
  const engine = OnePieceTestEngine.create({ hand: [SHAMROCK], activeDon: 8, trash: [CERBERUS, SOMMERS, SHAMROCK, KAROO] }, {});
  engine.play(SHAMROCK, 'south');
  engine.activateMain(engine.findCardInZone('south', 'character', SHAMROCK), 'south');

  const pick = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const cardOf = (id: string) => engine.getState().cards[id]!.cardId;
  assert.deepEqual(
    new Set(pick.candidates.map((c) => cardOf(c.ref.id))),
    new Set([CERBERUS, SOMMERS]),
    'the cost 8 Shamrock and untyped Karoo are not offered',
  );
  engine.resolveDecision('effectPlaySelection', { selectedIds: [engine.findCardInZone('south', 'trash', CERBERUS)] }, 'south');
  assert.ok(engine.getView('south').players.south.characters.some((c) => c?.cardId === CERBERUS));

  const again = engine.expectFailure({
    type: 'activateEffect',
    seat: 'south',
    sourceInstanceId: engine.findCardInZone('south', 'character', SHAMROCK),
    trigger: 'activateMain',
  });
  assert.equal(again.accepted, false, 'once per turn');
});

test('OP18-119 cannot use it when it was not played this turn', () => {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: SHAMROCK, playedOnTurn: 0 }], trash: [CERBERUS] }, {});
  const refused = engine.expectFailure({
    type: 'activateEffect',
    seat: 'south',
    sourceInstanceId: engine.findCardInZone('south', 'character', SHAMROCK),
    trigger: 'activateMain',
  });
  assert.equal(refused.accepted, false);
});

test('OP18-119 comes back from the trash after its player trashes a hand card when it is K.O.\'d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: SHAMROCK, playedOnTurn: 0, rested: true }], hand: [KAROO, VIVI] },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.attack(URASHIMA, engine.findCardInZone('south', 'character', SHAMROCK), 'north');
  engine.resolveDecision('battleCounter', { selectedIds: [] }, 'south');
  engine.resolveDecision('effectOptional', { optionId: 'yes' }, 'south');
  engine.resolveDecision('effectCostTrashFromHand', { selectedIds: [engine.findCardInZone('south', 'hand', KAROO)] }, 'south');

  const south = engine.getView('south').players.south;
  assert.ok(south.characters.some((c) => c?.cardId === SHAMROCK), 'Shamrock is back on the field');
  assert.deepEqual(south.hand.map((c) => c.cardId), [VIVI]);
  assert.deepEqual(south.trash.map((c) => c.cardId), [KAROO]);
});

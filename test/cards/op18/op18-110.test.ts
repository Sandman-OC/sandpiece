// OP18-110 Blueno, Character. What its printed text promises:
// - when played, its player looks at the top 4 cards of their deck, may add a card
//   whose type includes CP, other than a Blueno, to hand, and puts the rest on the
//   bottom in an order they choose;
// - [Trigger] its owner draws a card and may K.O. an opposing Character of cost 2 or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const BLUENO = 'OP18-110';
const KUMADORI = 'OP03-082'; // CP9
const SPANDAM_CHARACTER = 'OP03-086'; // CP9
const KAROO = 'ST01-003'; // untyped
const ROBIN = 'ST01-008'; // fifth card, below the four looked at
const VIVI = 'ST01-009'; // cost 2
const FRANKY = 'ST01-010'; // cost 4

test('OP18-110 adds a CP card other than Blueno from the top 4 and orders the rest at the bottom', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [BLUENO], deck: [BLUENO, KUMADORI, KAROO, SPANDAM_CHARACTER, ROBIN], activeDon: 1 },
    {},
  );
  engine.play(BLUENO, 'south');

  const pick = engine.pendingDecision('effectSearchSelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const cardOf = (id: string) => engine.getState().cards[id]!.cardId;
  assert.equal(pick.candidates.length, 4, 'four cards are looked at');
  assert.deepEqual(
    pick.candidates.filter((c) => c.legal).map((c) => cardOf(c.ref.id)),
    [KUMADORI, SPANDAM_CHARACTER],
    'the other Blueno and the untyped Karoo may not be taken',
  );
  const blueno = pick.candidates.find((c) => cardOf(c.ref.id) === BLUENO)!.ref.id;
  engine.expectFailure({ type: 'resolvePrompt', seat: 'south', promptId: engine.getView('south').decisions[0]!.id, selectedIds: [blueno] });
  const kumadori = pick.candidates.find((c) => cardOf(c.ref.id) === KUMADORI)!.ref.id;
  engine.resolveDecision('effectSearchSelection', { selectedIds: [kumadori] }, 'south');

  const order = engine.pendingDecision('effectSearchRemainderOrder', 'south').steps[0];
  assert.equal(order?.kind, 'orderItems');
  if (order?.kind !== 'orderItems') return;
  const chosen = [SPANDAM_CHARACTER, KAROO, BLUENO].map((cardId) => order.candidates.find((c) => cardOf(c.ref.id) === cardId)!.ref.id);
  engine.resolveDecision('effectSearchRemainderOrder', { selectedIds: chosen }, 'south');

  const state = engine.getState();
  assert.deepEqual(engine.getView('south').players.south.hand.map((c) => c.cardId), [KUMADORI]);
  assert.deepEqual(state.players.south.deck.map((id) => state.cards[id]!.cardId), [ROBIN, SPANDAM_CHARACTER, KAROO, BLUENO]);
});

test('OP18-110 [Trigger] draws and K.O.s an opposing Character of cost 2 or less', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }, { cardId: VIVI, playedOnTurn: 0 }] },
    { life: [BLUENO, KAROO], deck: [ROBIN, KAROO] },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');

  const pick = engine.pendingDecision('effectTargetSelection', 'north').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const vivi = engine.findCardInZone('south', 'character', VIVI);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [vivi], 'the cost 4 Franky is not offered');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [vivi] }, 'north');

  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === VIVI));
  assert.deepEqual(engine.getView('north').players.north.hand.map((c) => c.cardId), [ROBIN]);
});

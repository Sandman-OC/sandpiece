// OP18-094 Hee Hee Hee!! I Smell Adventure!!, Event. What its printed text promises:
// - [Main] its player looks at the top 5 cards of their deck, may add an Elbaph card
//   among them to hand, and puts the rest on the bottom in an order they choose;
// - [Trigger] its player draws a card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const EVENT = 'OP18-094';
const USOPP = 'OP17-080'; // Elbaph
const ZORO = 'OP18-092'; // Elbaph
const KAROO = 'ST01-003';
const VIVI = 'ST01-009';
const FRANKY = 'ST01-010';
const ROBIN = 'ST01-008'; // sixth card, below the five looked at

test('OP18-094 adds an Elbaph card from the top 5 and puts the rest at the bottom', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [EVENT], deck: [USOPP, KAROO, ZORO, VIVI, FRANKY, ROBIN], activeDon: 1 },
    {},
  );
  engine.play(EVENT, 'south');

  const pick = engine.pendingDecision('effectSearchSelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const cardOf = (id: string) => engine.getState().cards[id]!.cardId;
  assert.equal(pick.candidates.length, 5, 'five cards are looked at');
  assert.deepEqual(
    pick.candidates.filter((c) => c.legal).map((c) => cardOf(c.ref.id)),
    [USOPP, ZORO],
    'only Elbaph cards may be taken',
  );
  const zoro = pick.candidates.find((c) => cardOf(c.ref.id) === ZORO)!.ref.id;
  engine.resolveDecision('effectSearchSelection', { selectedIds: [zoro] }, 'south');

  const order = engine.pendingDecision('effectSearchRemainderOrder', 'south').steps[0];
  assert.equal(order?.kind, 'orderItems', 'its player chooses the order of the rest');
  if (order?.kind !== 'orderItems') return;
  const chosen = [FRANKY, VIVI, USOPP, KAROO].map((cardId) => order.candidates.find((c) => cardOf(c.ref.id) === cardId)!.ref.id);
  engine.resolveDecision('effectSearchRemainderOrder', { selectedIds: chosen }, 'south');

  const state = engine.getState();
  assert.deepEqual(engine.getView('south').players.south.hand.map((c) => c.cardId), [ZORO]);
  const deck = state.players.south.deck.map((id) => state.cards[id]!.cardId);
  assert.deepEqual(deck, [ROBIN, FRANKY, VIVI, USOPP, KAROO], 'the unseen sixth card is on top, the rest under it in the chosen order');
  assert.equal(state.capabilityHistory.length, 0);
});

test('OP18-094 [Trigger] draws a card', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
    { life: [EVENT, KAROO], deck: [VIVI, KAROO] },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');

  const north = engine.getView('north').players.north;
  assert.deepEqual(north.hand.map((c) => c.cardId), [VIVI]);
  assert.equal(north.deckCount, 1);
});

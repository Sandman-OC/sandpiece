// OP18-053 Mr.7 & Miss.Father'sDay, Character. What its printed text promises:
// - with at least one DON!! given to it, it has 1000 more power;
// - when played, its player looks at the top three cards of their deck, orders them
//   as they like and puts all three on the top or all three on the bottom.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-053'; // cost 2, 3000 base power
const A = 'OP01-066';
const B = 'OP01-076';
const C = 'OP01-092';
const D = 'OP02-006';
const E = 'OP02-007';

function deck(engine: OnePieceTestEngine) {
  return engine.getState().players.south.deck.map((id) => engine.getState().cards[id]!.cardId);
}

function playAndOrder(position: 'top' | 'bottom') {
  const engine = OnePieceTestEngine.create({ hand: [CARD], activeDon: 2, deck: [A, B, C, D, E] }, {});
  const south = engine.asSouth();
  south.play(CARD);
  const step = south.pendingDecision('effectRearrangeDeckOrder').steps[0];
  const looked = step?.kind === 'orderItems' ? step.candidates.map((c) => c.ref.id) : [];
  assert.deepEqual(looked.map((id) => engine.getState().cards[id]!.cardId), [A, B, C], 'exactly the top three are looked at');
  south.orderCards('effectRearrangeDeckOrder', [...looked].reverse());
  south.chooseOption('effectRearrangeDeckPosition', position);
  return engine;
}

test('OP18-053 has 1000 more power with a DON!! given', () => {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: CARD, playedOnTurn: 0 }], activeDon: 1 }, {});
  engine.asSouth().attachDon(CARD, 1);
  assert.equal(engine.getView('south').players.south.characters[0]!.power, 5000, '3000 + 1000 for the DON!! + 1000');
});

test('OP18-053 reorders the top 3 cards and keeps them on top', () => {
  assert.deepEqual(deck(playAndOrder('top')), [C, B, A, D, E]);
});

test('OP18-053 reorders the top 3 cards and puts them at the bottom', () => {
  assert.deepEqual(deck(playAndOrder('bottom')), [D, E, C, B, A]);
});

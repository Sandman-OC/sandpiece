// OP18-067 Charlotte Smoothie, Character. What its printed text promises:
// - when played, its player may trash a Big Mom Pirates card from hand to draw two.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-067'; // cost 1
const BOBBIN = 'OP03-103'; // Big Mom Pirates
const KRIEG = 'OP01-066'; // Krieg Pirates

test('OP18-067 trashes a Big Mom Pirates card to draw 2', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD, BOBBIN, KRIEG], activeDon: 1, deck: 5 }, {});
  const south = engine.asSouth();

  south.play(CARD);
  south.acceptOptional();

  const view = south.view().players.south;
  assert.deepEqual(view.trash.map((c) => c.cardId), [BOBBIN], 'Bobbin was trashed, Krieg was not');
  assert.ok(view.hand.some((c) => c.cardId === KRIEG));
  assert.equal(view.hand.length, 3, 'Krieg and 2 drawn cards');
});

test('OP18-067 draws nothing without a Big Mom Pirates card in hand', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD, KRIEG], activeDon: 1, deck: 5 }, {});
  const south = engine.asSouth();

  south.play(CARD);
  if (engine.hasPendingChoice('south')) south.acceptOptional();

  assert.deepEqual(south.view().players.south.hand.map((c) => c.cardId), [KRIEG], 'nothing was drawn');
});

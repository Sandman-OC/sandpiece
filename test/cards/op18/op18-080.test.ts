// OP18-080 Van Augur, Character. What its printed text promises:
// - once per turn, on its player's own turn, when a card is trashed from their hand
//   by their Marshall.D.Teach Leader's effect, they draw one card if they have no
//   other Van Augur;
// - when it is K.O.'d, its player draws one card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-080';
const TEACH = 'OP09-081'; // Leader: Activate: Main, trash a card from hand
const PRAY = 'OP18-059'; // Event: Main, rest 1 DON!! and trash a Baroque Works card from hand to draw 2
const CROCODILE = 'OP02-053'; // Former Baroque Works
const KRIEG = 'OP01-066';
const URASHIMA = 'OP01-092'; // 9000 power, no effect

function activateTeach(engine: OnePieceTestEngine) {
  const south = engine.asSouth();
  south.activateMain(TEACH);
  south.acceptOptional();
  south.choose('effectCostTrashFromHand', [engine.getState().players.south.hand[0]!]);
}

test('OP18-080 draws 1 when its Teach Leader\'s effect trashes a card from hand, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: TEACH, character: [{ cardId: CARD, playedOnTurn: 0 }], hand: [KRIEG, KRIEG, KRIEG], deck: 5 },
    {},
  );

  activateTeach(engine);
  assert.equal(engine.getView('south').players.south.hand.length, 3, 'one trashed, one drawn');

  activateTeach(engine);
  assert.equal(engine.getView('south').players.south.hand.length, 2, 'no second draw this turn');
});

test('OP18-080 does not draw with another Van Augur on the field', () => {
  const engine = OnePieceTestEngine.create(
    {
      leaderCardId: TEACH,
      character: [
        { cardId: CARD, playedOnTurn: 0 },
        { cardId: CARD, playedOnTurn: 0 },
      ],
      hand: [KRIEG, KRIEG, KRIEG],
      deck: 5,
    },
    {},
  );

  activateTeach(engine);
  assert.equal(engine.getView('south').players.south.hand.length, 2, 'neither copy draws');
});

test('OP18-080 does not draw when another effect trashes from hand', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: TEACH, character: [{ cardId: CARD, playedOnTurn: 0 }], hand: [PRAY, CROCODILE, KRIEG], activeDon: 1, deck: 5 },
    {},
  );
  const south = engine.asSouth();

  south.play(PRAY);
  south.acceptOptional();

  const view = south.view().players.south;
  assert.ok(view.trash.some((c) => c.cardId === CROCODILE), 'the Event trashed Crocodile');
  assert.equal(view.hand.length, 3, 'Krieg and the Event\'s 2 cards, nothing more');
});

test('OP18-080 draws 1 when it is K.O.d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: CARD, playedOnTurn: 0, rested: true }], deck: 5 },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  const handBefore = engine.getView('south').players.south.hand.length;

  engine.asNorth().attack(URASHIMA, CARD);

  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === CARD), 'Van Augur was K.O.d');
  assert.equal(engine.getView('south').players.south.hand.length, handBefore + 1, 'draws 1');
});

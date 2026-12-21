// OP18-056 Mr.13 & Ms.Friday, Character. What its printed text promises:
// - with at least one DON!! given to it, it has 1000 more power;
// - when played, its player may put another of their Characters whose types include
//   Baroque Works at the bottom of their deck to make the opponent trash a card
//   from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-056'; // Baroque Works, cost 2, 3000 base power
const ACCELEGATOR = 'OP18-043'; // Baroque Works, no effect
const KRIEG = 'OP01-066'; // Krieg Pirates, no effect
const CROCODILE = 'OP02-053'; // Former Baroque Works, no effect

test('OP18-056 has 1000 more power with a DON!! given', () => {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: CARD, playedOnTurn: 0 }], activeDon: 1 }, {});
  engine.asSouth().attachDon(CARD, 1);
  assert.equal(engine.getView('south').players.south.characters[0]!.power, 5000, '3000 + 1000 for the DON!! + 1000');
});

test('OP18-056 puts another Baroque Works Character at the bottom of the deck to make the opponent trash 1', () => {
  const engine = OnePieceTestEngine.create(
    {
      hand: [CARD],
      activeDon: 2,
      character: [
        { cardId: ACCELEGATOR, playedOnTurn: 0 },
        { cardId: CROCODILE, playedOnTurn: 0 },
        { cardId: KRIEG, playedOnTurn: 0 },
      ],
      deck: 3,
    },
    { hand: 3 },
  );
  const south = engine.asSouth();

  south.play(CARD);
  south.acceptOptional();
  const payment = south.pendingDecision('effectCostReturnCharacterToDeck').steps[0];
  const offered = payment?.kind === 'payCost' ? payment.candidates.map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
  assert.deepEqual(offered, [ACCELEGATOR, CROCODILE], 'neither the Krieg Pirates Character nor itself');
  south.choose('effectCostReturnCharacterToDeck', [south.findOnField(ACCELEGATOR)]);
  const north = engine.asNorth();
  north.trashFromHand(engine.getState().players.north.hand[0]!);

  const deck = engine.getState().players.south.deck;
  assert.equal(engine.getState().cards[deck.at(-1)!]!.cardId, ACCELEGATOR, 'Accelegator is at the bottom of the deck');
  assert.equal(north.view().players.north.hand.length, 2, 'the opponent trashed 1');
  assert.equal(north.view().players.north.trash.length, 1);
});

test('OP18-056 cannot pay with no other Baroque Works Character', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD], activeDon: 2, character: [{ cardId: KRIEG, playedOnTurn: 0 }] },
    { hand: 3 },
  );
  engine.asSouth().play(CARD);
  assert.equal(engine.hasPendingChoice('south'), false, 'the effect is not offered');
  assert.equal(engine.getView('north').players.north.hand.length, 3);
});

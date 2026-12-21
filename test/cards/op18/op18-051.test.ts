// OP18-051 Mr.4 & Miss.MerryChristmas, Character. What its printed text promises:
// - with at least one DON!! given to it, it has 1000 more power;
// - when played, its player may rest five DON!! to put up to one Character of cost
//   6 or less and up to one Character of cost 5 or less at the bottom of their
//   owners' decks, each owner ordering their own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-051'; // cost 2, 3000 base power
const THATCH = 'OP02-007'; // cost 6, no effect
const KINGDEW = 'OP02-006'; // cost 5, no effect
const URASHIMA = 'OP01-092'; // cost 7, no effect

function legalCards(engine: OnePieceTestEngine, intent: 'effectTargetSelection') {
  const step = engine.pendingDecision(intent, 'south').steps[0];
  return step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
}

test('OP18-051 has 1000 more power with a DON!! given', () => {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: CARD, playedOnTurn: 0 }], activeDon: 1 }, {});
  engine.asSouth().attachDon(CARD, 1);
  assert.equal(engine.getView('south').players.south.characters[0]!.power, 5000, '3000 + 1000 for the DON!! + 1000');
});

test('OP18-051 rests 5 DON!! to put a cost 6 or less and a cost 5 or less Character at the bottom of the deck', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD], activeDon: 7 },
    {
      character: [
        { cardId: THATCH, playedOnTurn: 0 },
        { cardId: THATCH, playedOnTurn: 0 },
        { cardId: KINGDEW, playedOnTurn: 0 },
        { cardId: URASHIMA, playedOnTurn: 0 },
      ],
      deck: 3,
    },
  );
  const south = engine.asSouth();

  south.play(CARD);
  south.acceptOptional();
  assert.equal(south.view().players.south.activeDon, 0, 'the 5 DON!! left after playing it were rested');
  const first = legalCards(engine, 'effectTargetSelection');
  assert.ok(first.includes(THATCH) && first.includes(KINGDEW) && !first.includes(URASHIMA), 'the cost 7 Character is never offered');
  south.chooseTargets(THATCH);
  const second = legalCards(engine, 'effectTargetSelection');
  assert.ok(second.includes(KINGDEW) && second.includes(CARD), 'the second pick is any Character of cost 5 or less');
  assert.ok(!second.includes(THATCH) && !second.includes(URASHIMA), 'the other cost 6 Thatch and the cost 7 Character are not');
  south.chooseTargets(KINGDEW);
  const north = engine.asNorth();
  if (north.hasPendingChoice()) {
    const order = north.pendingDecision('effectReturnToDeckOwnerOrder').steps[0];
    north.orderCards('effectReturnToDeckOwnerOrder', order?.kind === 'orderItems' ? order.candidates.map((c) => c.ref.id) : []);
  }

  assert.deepEqual(
    north.view().players.north.characters.filter((c) => c).map((c) => c!.cardId),
    [THATCH, URASHIMA],
  );
  const deck = engine.getState().players.north.deck.map((id) => engine.getState().cards[id]!.cardId);
  assert.deepEqual(new Set(deck.slice(-2)), new Set([THATCH, KINGDEW]), 'both are at the bottom of their owner\'s deck');
});

test('OP18-051 may be declined and then rests no DON!!', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD], activeDon: 7 }, { character: [{ cardId: THATCH, playedOnTurn: 0 }] });
  engine.asSouth().play(CARD);
  engine.asSouth().declineOptional();
  assert.equal(engine.getView('south').players.south.activeDon, 5);
  assert.equal(engine.getView('north').players.north.characters[0]?.cardId, THATCH);
});

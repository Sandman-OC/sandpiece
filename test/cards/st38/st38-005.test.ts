// ST38-005 Miss Doublefinger(Zala), Character. What its printed text promises:
// - Blocker;
// - when played and when K.O.d, its player looks at the top 3 cards of their
//   deck and puts them, in an order they choose, on the top or the bottom;
//   then draws 1 and trashes 1 from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const DOUBLEFINGER = 'ST38-005';
const ZORO = 'ST14-013'; // a second hand card, no effect
const DECK = ['ST01-003', 'ST01-008', 'ST01-009', 'ST01-010', 'ST02-011', 'ST02-012'];

function lookDrawAndTrash(engine: OnePieceTestEngine) {
  const deck = engine.getState().players.south.deck;
  const looked = deck.slice(0, 3);
  const nextTop = deck[3]!;
  const order = [...looked].reverse();
  engine.resolveDecision('effectRearrangeDeckOrder', { selectedIds: order }, 'south');
  engine.resolveDecision('effectRearrangeDeckPosition', { optionId: 'bottom' }, 'south');
  assert.deepEqual(engine.getState().players.south.deck.slice(-3), order, 'the three go to the bottom in the chosen order');
  assert.ok(engine.getState().players.south.hand.includes(nextTop), 'the card under them is drawn');
  engine.resolveDecision('effectTrashFromHandSelection', { selectedIds: [nextTop] }, 'south');
  return nextTop;
}

test('ST38-005 sorts the top 3 to the bottom, draws 1 and trashes 1 when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [DOUBLEFINGER, ZORO], deck: DECK, activeDon: 4 }, {});

  engine.playCard(DOUBLEFINGER, 'south');
  const drawn = lookDrawAndTrash(engine);

  const south = engine.getState().players.south;
  assert.deepEqual(south.trash, [drawn], 'one card is trashed');
  assert.equal(south.hand.length, 1, 'the hand ends one up, one down');
});

test('ST38-005 blocks, and when K.O.d does the same look, draw and trash', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: DOUBLEFINGER, playedOnTurn: 0 }], hand: [ZORO], deck: DECK },
    { activeDon: 1 },
  );
  const doublefinger = engine.findCardInZone('south', 'character', DOUBLEFINGER);
  const lifeBefore = engine.getView('south').players.south.lifeCount;

  engine.endTurn('south');
  engine.attachDon(engine.leader('north'), 1, 'north');
  engine.asNorth().attack(engine.leader('north'), engine.leader('south'));
  engine.asSouth().chooseBlocker(DOUBLEFINGER);
  engine.asSouth().chooseCounter();
  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore, 'the block keeps the Leader safe');
  assert.ok(engine.getState().players.south.trash.includes(doublefinger), 'the 6000-power attack K.O.s it');

  const drawn = lookDrawAndTrash(engine);
  assert.ok(engine.getState().players.south.trash.includes(drawn));
});

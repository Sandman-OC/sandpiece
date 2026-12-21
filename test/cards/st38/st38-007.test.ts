// ST38-007 Miss.MerryChristmas(Drophy), Character. What its printed text promises:
// - Blocker;
// - when K.O.d, if its player holds 4 or fewer cards, they draw 1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const DROPHY = 'ST38-007';

function blockAndLose(handSize: number) {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: DROPHY, playedOnTurn: 0 }], hand: handSize, deck: 10 },
    { activeDon: 2 },
  );
  const drophy = engine.findCardInZone('south', 'character', DROPHY);
  const lifeBefore = engine.getView('south').players.south.lifeCount;
  engine.endTurn('south');
  engine.asNorth().attack(engine.leader('north'), engine.leader('south'));
  engine.asSouth().chooseBlocker(DROPHY);
  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore, 'the block keeps the Leader safe');
  assert.ok(engine.getState().players.south.trash.includes(drophy), 'Drophy is K.O.d');
  return engine;
}

test('ST38-007 blocks and, K.O.d with 4 cards in hand, draws 1', () => {
  const engine = blockAndLose(4);
  assert.equal(engine.getState().players.south.hand.length, 5);
});

test('ST38-007 draws nothing when K.O.d with 5 cards in hand', () => {
  const engine = blockAndLose(5);
  assert.equal(engine.getState().players.south.hand.length, 5);
});

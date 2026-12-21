// EB05-020 My name is Shirahoshi!!, Event. What its printed text promises: as
// a [Main], its player may rest their Shirahoshi Leader to draw 2 cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const MY_NAME = 'EB05-020';
const SHIRAHOSHI_LEADER = 'OP11-022';
const OTHER_LEADER = 'OP13-001';

type Seat = 'south' | 'north';
const board = (engine: OnePieceTestEngine, seat: Seat) => engine.getView(seat).players[seat];

test('EB05-020 rests a Shirahoshi Leader to draw 2', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: SHIRAHOSHI_LEADER, hand: [MY_NAME], deck: 10, activeDon: 1 },
    {},
  );
  engine.play(MY_NAME, 'south');
  engine.acceptLeadingOptional('south');
  assert.equal(board(engine, 'south').leader.rested, true, 'the Leader is rested to pay');
  assert.equal(board(engine, 'south').hand.length, 2);
  assert.equal(engine.getState().players.south.deck.length, 8);
});

test('EB05-020 draws nothing with a Leader other than Shirahoshi', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: OTHER_LEADER, hand: [MY_NAME], deck: 10, activeDon: 1 },
    {},
  );
  engine.play(MY_NAME, 'south');
  assert.equal(engine.hasPendingChoice('south'), false, 'nothing is offered');
  assert.equal(board(engine, 'south').leader.rested, false);
  assert.equal(board(engine, 'south').hand.length, 0);
});

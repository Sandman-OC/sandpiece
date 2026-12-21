// OP18-063 Kiwi & Mozu, Character. What its printed text promises:
// - when played, its player may K.O. one of their own Stages of cost 5 or less to
//   add up to one rested DON!! from their DON!! deck.
// The engine has no K.O.-a-Stage cost, so the definition runs the K.O. as the first
// step and adds the DON!! only once the Stage was K.O.'d.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-063'; // cost 3
const BIRDCAGE = 'OP05-040'; // Stage, cost 5, inactive without a Doflamingo Leader
const ARK_NOAH = 'OP06-041'; // Stage, cost 6, only an On Play

test('OP18-063 K.O.s a cost 5 Stage to add 1 rested DON!!', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD], activeDon: 3, stage: BIRDCAGE, donDeckCount: 5 }, {});
  const south = engine.asSouth();

  south.play(CARD);
  south.acceptOptional();
  south.chooseAddDon(1);

  const view = south.view().players.south;
  assert.ok(view.trash.some((c) => c.cardId === BIRDCAGE), 'the Stage was K.O.d');
  assert.equal(view.restedDon, 4, '3 rested to play it and 1 added rested');
  assert.equal(engine.getState().players.south.donDeckCount, 4);
});

test('OP18-063 offers nothing with only a cost 6 Stage', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD], activeDon: 3, stage: ARK_NOAH, donDeckCount: 5 }, {});
  const south = engine.asSouth();

  south.play(CARD);

  assert.equal(engine.hasPendingChoice('south'), false, 'no K.O. is offered');
  assert.ok(!south.view().players.south.trash.some((c) => c.cardId === ARK_NOAH), 'the Stage stays');
  assert.equal(engine.getState().players.south.donDeckCount, 5);
});

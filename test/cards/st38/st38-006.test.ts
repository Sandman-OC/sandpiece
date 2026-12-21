// ST38-006 Miss.Valentine(Mikita), Character. What its printed text promises:
// - when K.O.d, if its player's Leader's types include Baroque Works, they draw 2.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const VALENTINE = 'ST38-006';
const BAROQUE_LEADER = 'ST38-001';
const OTHER_LEADER = 'OP13-001'; // not Baroque Works

function koValentine(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, character: [{ cardId: VALENTINE, playedOnTurn: 0, rested: true }], deck: 10 },
    { activeDon: 2 },
  );
  const valentine = engine.findCardInZone('south', 'character', VALENTINE);
  engine.endTurn('south');
  engine.asNorth().attack(engine.leader('north'), valentine);
  assert.ok(engine.getState().players.south.trash.includes(valentine), 'Valentine is K.O.d');
  return engine;
}

test('ST38-006 draws 2 when K.O.d under a Baroque Works Leader', () => {
  const engine = koValentine(BAROQUE_LEADER);
  assert.equal(engine.getState().players.south.hand.length, 2);
});

test('ST38-006 draws nothing when K.O.d under another Leader', () => {
  const engine = koValentine(OTHER_LEADER);
  assert.equal(engine.getState().players.south.hand.length, 0);
});

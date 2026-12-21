// EB05-022 Octopako, Character. What its printed text promises: when it is
// K.O.'d, its player draws 2 cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const OCTOPAKO = 'EB05-022';
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power, no effect

type Seat = 'south' | 'north';
const board = (engine: OnePieceTestEngine, seat: Seat) => engine.getView(seat).players[seat];

test('EB05-022 draws 2 cards when K.O.\'d in battle', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: OCTOPAKO, rested: true }], deck: 10 },
    { character: [{ cardId: MOUNTAIN_GOD, playedOnTurn: 0 }], deck: 10 },
    { activeSeat: 'north' },
  );
  const octopako = engine.findCardInZone('south', 'character', OCTOPAKO);

  engine.asNorth().attack(MOUNTAIN_GOD, octopako);
  assert.ok(board(engine, 'south').trash.some((c) => c.instanceId === octopako), 'Octopako is K.O.\'d');
  assert.equal(board(engine, 'south').hand.length, 2);
  assert.equal(engine.getState().players.south.deck.length, 8);
});

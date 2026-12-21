// EB05-036 Tsuru, Character. What its printed text promises: when played, if
// its player's Leader is a Navy, they draw 1 and may add up to 1 rested DON!!
// from their DON!! deck; with any other Leader nothing happens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const TSURU = 'EB05-036';
const NAVY_LEADER = 'OP02-093'; // Smoker, Navy
const STRAW_HAT_LEADER = 'OP13-001'; // not Navy

function playTsuru(leaderCardId: string) {
  const engine = OnePieceTestEngine.create({ leaderCardId, hand: [TSURU], activeDon: 4 }, {});
  engine.asSouth().play(TSURU);
  return engine;
}

test('EB05-036 draws 1 and adds 1 rested DON!! under a Navy Leader', () => {
  const engine = playTsuru(NAVY_LEADER);
  assert.equal(engine.getView('south').players.south.hand.length, 1, 'drew 1');
  engine.asSouth().chooseAddDon(1);
  const south = engine.getView('south').players.south;
  assert.equal(south.restedDon, 5, 'four paid for Tsuru and one added rested');
  assert.equal(south.donDeckCount, 9);
});

test('EB05-036 does nothing under a Leader without the Navy type', () => {
  const engine = playTsuru(STRAW_HAT_LEADER);
  const south = engine.getView('south').players.south;
  assert.equal(engine.hasPendingChoice('south'), false);
  assert.equal(south.hand.length, 0, 'no draw');
  assert.equal(south.donDeckCount, 10, 'no DON!! added');
});

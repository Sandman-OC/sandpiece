// EB05-040 You Need Me, Don't You?!!, Event. What its printed text promises:
// - Main: its player may return 1 of their active DON!! to the DON!! deck; if
//   their Leader is of the Donquixote Pirates, they draw 3 and trash 1 from hand;
// - Counter: their Leader gets +2000 power for the battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const EVENT = 'EB05-040';
const DONQUIXOTE_LEADER = 'OP01-060'; // Doflamingo, Donquixote Pirates
const OTHER_LEADER = 'OP13-001'; // not Donquixote Pirates
const HIGUMA = 'OP13-013';
const ULTI = 'EB05-032'; // 6000 power, no effect

function playForMain(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, hand: [EVENT, HIGUMA], activeDon: 1, restedDon: 2 },
    {},
  );
  engine.asSouth().play(EVENT);
  engine.asSouth().acceptOptional();
  const south = engine.getView('south').players.south;
  assert.equal(south.activeDon, 0, 'the active DON!! was returned');
  assert.equal(south.restedDon, 2, 'the rested DON!! stay');
  assert.equal(south.donDeckCount, 11);
  return engine;
}

test('EB05-040 Main returns an active DON!! to draw 3 and trash 1 under a Donquixote Pirates Leader', () => {
  const engine = playForMain(DONQUIXOTE_LEADER);
  assert.equal(engine.getView('south').players.south.hand.length, 4, 'one card kept plus three drawn');
  engine.asSouth().trashFromHand(engine.getState().players.south.hand[0]!);
  const south = engine.getView('south').players.south;
  assert.equal(south.hand.length, 3);
  assert.deepEqual(south.trash.map((c) => c.cardId).sort(), [EVENT, HIGUMA].sort());
});

test('EB05-040 Main draws nothing under another Leader', () => {
  const engine = playForMain(OTHER_LEADER);
  assert.equal(engine.hasPendingChoice('south'), false);
  assert.equal(engine.getView('south').players.south.hand.length, 1);
});

test('EB05-040 Counter gives the Leader +2000, enough to stop a 6000 attack', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: OTHER_LEADER, hand: [EVENT] },
    { character: [{ cardId: ULTI, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(ULTI, engine.leader('south'));
  engine.asSouth().chooseCounter(EVENT);

  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, 4, '7000 beats 6000, no Life lost');
  assert.equal(south.leader.power, 5000, 'the boost lasts only for the battle');
});

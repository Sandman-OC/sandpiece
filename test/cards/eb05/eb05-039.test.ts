// EB05-039 Pink Hornet, Event. What its printed text promises:
// - Main: its player may return 1 DON!! from their field; if their Leader is of
//   The Vinsmoke Family, up to 1 opposing Character gets -4000 power for the turn;
// - Counter: its player may return 1 DON!! for their Leader to get +4000 power
//   for the battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const PINK_HORNET = 'EB05-039';
const VINSMOKE_LEADER = 'OP12-041'; // Sanji, The Vinsmoke Family
const OTHER_LEADER = 'OP13-001'; // not The Vinsmoke Family
const HIGUMA = 'OP13-013'; // 3000 power
const CROCUS = 'EB01-041'; // 8000 power, no effect

function playForMain(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, hand: [PINK_HORNET], activeDon: 2 },
    { character: [HIGUMA] },
  );
  engine.asSouth().play(PINK_HORNET);
  engine.asSouth().acceptOptional();
  engine.resolveDecision('effectCostReturnDon', { selectedIds: ['rested-don:0'] }, 'south');
  assert.equal(engine.getView('south').players.south.donDeckCount, 11, 'one DON!! returned');
  return engine;
}

const higumaPower = (engine: OnePieceTestEngine) =>
  engine.getView('north').players.north.characters.find((c) => c?.cardId === HIGUMA)?.power;

test('EB05-039 Main gives an opposing Character -4000 under a Vinsmoke Family Leader', () => {
  const engine = playForMain(VINSMOKE_LEADER);
  engine.asSouth().chooseTargets(HIGUMA);
  assert.equal(higumaPower(engine), -1000);
});

test('EB05-039 Main does nothing under another Leader', () => {
  const engine = playForMain(OTHER_LEADER);
  assert.equal(engine.hasPendingChoice('south'), false, 'no target is asked for');
  assert.equal(higumaPower(engine), 3000);
});

test('EB05-039 Counter returns 1 DON!! for +4000 on the Leader, enough to stop an 8000 attack', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: OTHER_LEADER, hand: [PINK_HORNET], activeDon: 2 },
    { character: [{ cardId: CROCUS, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(CROCUS, engine.leader('south'));
  engine.asSouth().chooseCounter(PINK_HORNET);
  engine.asSouth().acceptOptional();
  engine.resolveDecision('effectCostReturnDon', { selectedIds: ['rested-don:0'] }, 'south');

  const south = engine.getView('south').players.south;
  assert.equal(south.donDeckCount, 11, 'one DON!! returned');
  assert.equal(south.lifeCount, 4, '9000 beats 8000, no Life lost');
  assert.equal(south.leader.power, 5000, 'the boost lasts only for the battle');
});

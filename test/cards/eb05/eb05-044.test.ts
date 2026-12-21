// EB05-044 Ms. Father's Day, Character. What its printed text promises: when
// played, if its player's Leader has a type including Baroque Works and the
// opponent has a Character of cost 0, the opposing Leader gets -1000 power for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const FATHERS_DAY = 'EB05-044';
const BAROQUE_LEADER = 'ST38-001'; // Mr.0(Crocodile), Baroque Works
const ICE_AGE = 'OP02-117'; // Event: up to 1 opposing Character gets -5 cost this turn
const HIGUMA = 'OP13-013'; // cost 1

const OTHER_LEADER = 'OP13-001'; // no Baroque Works type

function setUp(leaderCardId = BAROQUE_LEADER) {
  return OnePieceTestEngine.create(
    { leaderCardId, hand: [ICE_AGE, FATHERS_DAY], activeDon: 3 },
    { character: [HIGUMA] },
  );
}

function lowerHigumaToCost0(engine: OnePieceTestEngine) {
  engine.asSouth().play(ICE_AGE);
  engine.asSouth().chooseTargets(HIGUMA);
  assert.equal(engine.getView('north').players.north.characters[0]?.cost, 0, 'Higuma now costs 0');
}

const northLeaderPower = (engine: OnePieceTestEngine) => engine.getView('north').players.north.leader.power;

test('EB05-044 gives the opposing Leader -1000 when the opponent has a cost 0 Character', () => {
  const engine = setUp();
  lowerHigumaToCost0(engine);
  engine.asSouth().play(FATHERS_DAY);
  assert.equal(northLeaderPower(engine), 4000);
  engine.asSouth().endTurn();
  assert.equal(northLeaderPower(engine), 5000, 'only for the turn');
});

test('EB05-044 does nothing under a Leader without a Baroque Works type', () => {
  const engine = setUp(OTHER_LEADER);
  lowerHigumaToCost0(engine);
  engine.asSouth().play(FATHERS_DAY);
  assert.equal(northLeaderPower(engine), 5000);
});

test('EB05-044 does nothing when the opponent has no cost 0 Character', () => {
  const engine = setUp();
  engine.asSouth().play(FATHERS_DAY);
  assert.equal(engine.getView('north').players.north.characters[0]?.cost, 1);
  assert.equal(northLeaderPower(engine), 5000);
});

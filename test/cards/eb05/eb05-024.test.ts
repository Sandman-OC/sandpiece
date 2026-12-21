// EB05-024 Little Sadi, Character. What its printed text promises: while its
// player's Leader has the Impel Down type, it has [Blocker] and +2 cost.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const SADI = 'EB05-024'; // printed cost 1
const IMPEL_DOWN_LEADER = 'OP02-071';
const OTHER_LEADER = 'OP13-001';
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power, no effect

type Seat = 'south' | 'north';
const board = (engine: OnePieceTestEngine, seat: Seat) => engine.getView(seat).players[seat];

function prompt(engine: OnePieceTestEngine, seat: Seat) {
  const decision = engine.getView(seat).decisions.find((d) => d.kind !== 'chooseAction');
  assert.ok(decision, `${seat} is asked to choose`);
  return decision;
}

function offered(engine: OnePieceTestEngine, seat: Seat): string[] {
  const step = prompt(engine, seat).steps[0];
  assert.ok(step && 'candidates' in step, 'a pick of cards is asked for');
  return step.candidates.filter((c) => c.legal !== false).map((c) => c.ref.id);
}

function setup(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, character: [SADI], life: 4, deck: 10 },
    { character: [{ cardId: MOUNTAIN_GOD, playedOnTurn: 0 }], deck: 10 },
    { activeSeat: 'north' },
  );
  const sadi = engine.findCardInZone('south', 'character', SADI);
  const costOf = () => board(engine, 'south').characters.find((c) => c?.instanceId === sadi)?.cost;
  return { engine, sadi, costOf };
}

test('EB05-024 has [Blocker] and cost 3 under an Impel Down Leader', () => {
  const { engine, sadi, costOf } = setup(IMPEL_DOWN_LEADER);
  assert.equal(costOf(), 3);
  engine.asNorth().attack(MOUNTAIN_GOD, engine.leader('south'));
  assert.ok(offered(engine, 'south').includes(sadi), 'it is offered as a blocker');
  engine.asSouth().chooseBlocker(sadi);
  assert.equal(board(engine, 'south').lifeCount, 4, 'the Leader is not hit');
  assert.ok(board(engine, 'south').trash.some((c) => c.instanceId === sadi), 'Sadi took the attack');
});

test('EB05-024 has no [Blocker] and its printed cost under another Leader', () => {
  const { engine, costOf } = setup(OTHER_LEADER);
  assert.equal(costOf(), 1);
  engine.asNorth().attack(MOUNTAIN_GOD, engine.leader('south'));
  assert.equal(engine.hasPendingChoice('south'), false, 'no blocker is offered');
  assert.equal(board(engine, 'south').lifeCount, 3, 'the Leader is hit');
});

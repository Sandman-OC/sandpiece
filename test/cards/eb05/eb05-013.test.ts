// EB05-013 Shirley, Character. What its printed text promises: once per turn,
// when the opponent attacks, its player may rest 1 DON!! to give their
// Fish-Man or Merfolk Leader +2000 power during this battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const SHIRLEY = 'EB05-013';
const SHIRAHOSHI_LEADER = 'OP11-022'; // Merfolk, 5000 power
const OTHER_LEADER = 'OP13-001'; // Supernovas, 5000 power
const KOMEI = 'EB02-034'; // 6000 power, no effect
const MOUNTAIN_GOD = 'EB01-018'; // kept in hand so the battle stops at the counter step

type Seat = 'south' | 'north';
const board = (engine: OnePieceTestEngine, seat: Seat) => engine.getView(seat).players[seat];

function prompt(engine: OnePieceTestEngine, seat: Seat) {
  const decision = engine.getView(seat).decisions.find((d) => d.kind !== 'chooseAction');
  assert.ok(decision, `${seat} is asked to choose`);
  return decision;
}

// Two 6000 power attackers against a 5000 power Leader: each hits unless the
// Leader gets the +2000.
function setup(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, character: [SHIRLEY], hand: [MOUNTAIN_GOD], life: 4, deck: 10, activeDon: 2 },
    { character: [{ cardId: KOMEI, playedOnTurn: 0 }, { cardId: KOMEI, playedOnTurn: 0 }], deck: 10 },
    { activeSeat: 'north' },
  );
  const attackers = engine.getState().players.north.characterArea.filter((id): id is string => Boolean(id));
  return { engine, attackers, leader: engine.leader('south') };
}

test('EB05-013 rests 1 DON!! to give a Merfolk Leader +2000 for the battle, once per turn', () => {
  const { engine, attackers, leader } = setup(SHIRAHOSHI_LEADER);

  engine.asNorth().attack(attackers[0]!, leader);
  engine.acceptLeadingOptional('south');
  assert.equal(board(engine, 'south').activeDon, 1, '1 DON!! is rested');
  assert.equal(board(engine, 'south').leader.power, 7000);
  engine.asSouth().chooseCounter();
  assert.equal(board(engine, 'south').lifeCount, 4, 'the 7000 power Leader is not hit');
  assert.equal(board(engine, 'south').leader.power, 5000, 'the boost ends with the battle');

  engine.asNorth().attack(attackers[1]!, leader);
  assert.notEqual(prompt(engine, 'south').kind, 'confirm', 'the effect is not offered a second time');
  engine.asSouth().chooseCounter();
  assert.equal(board(engine, 'south').activeDon, 1, 'no second DON!! is rested');
  assert.equal(board(engine, 'south').lifeCount, 3, 'the second attack hits');
});

test('EB05-013 gives no power to a Leader that is neither Fish-Man nor Merfolk', () => {
  const { engine, attackers, leader } = setup(OTHER_LEADER);
  engine.asNorth().attack(attackers[0]!, leader);
  engine.acceptLeadingOptional('south');
  assert.equal(board(engine, 'south').leader.power, 5000);
  engine.asSouth().chooseCounter();
  assert.equal(board(engine, 'south').lifeCount, 3, 'the Leader is hit');
});

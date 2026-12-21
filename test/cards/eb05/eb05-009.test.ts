// EB05-009 Fight and Die with Me!!!, Event. What its printed text promises:
// - [Main]: all of its player's Characters with 4000 base power or less gain
//   +1000 power until the end of the opponent's next End Phase;
// - [Counter]: its player's Leader gains +3000 power during this battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const FIGHT = 'EB05-009';
const LINDBERGH = 'OP09-114'; // 4000 base power
const FOSSA = 'OP03-010'; // 2000 base power
const SABO = 'EB02-002'; // 5000 base power
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power, no effect

type Seat = 'south' | 'north';
const board = (engine: OnePieceTestEngine, seat: Seat) => engine.getView(seat).players[seat];
const powerOf = (engine: OnePieceTestEngine, seat: Seat, id: string) =>
  board(engine, seat).characters.find((c) => c?.instanceId === id)?.power;

test('EB05-009 gives every Character of 4000 base power or less +1000 until the end of the opponent\'s next turn', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [FIGHT], character: [LINDBERGH, FOSSA, SABO], deck: 10, activeDon: 1 },
    { deck: 10 },
  );
  const [lindbergh, fossa, sabo] = [LINDBERGH, FOSSA, SABO].map((id) => engine.findCardInZone('south', 'character', id)) as [
    string,
    string,
    string,
  ];

  engine.play(FIGHT, 'south');
  assert.equal(powerOf(engine, 'south', lindbergh), 5000);
  assert.equal(powerOf(engine, 'south', fossa), 3000);
  assert.equal(powerOf(engine, 'south', sabo), 5000, 'the 5000 base power Sabo gains nothing');

  engine.endTurn('south');
  assert.equal(powerOf(engine, 'south', lindbergh), 5000, 'still +1000 during the opponent turn');
  engine.endTurn('north');
  assert.equal(powerOf(engine, 'south', lindbergh), 4000, 'gone after the opponent End Phase');
});

test('EB05-009 as a Counter gives the Leader +3000 for the battle', () => {
  // A 7000 power attacker hits a 5000 power Leader unless it gains +3000.
  const engine = OnePieceTestEngine.create(
    { hand: [FIGHT], deck: 10, activeDon: 1 },
    { character: [{ cardId: MOUNTAIN_GOD, playedOnTurn: 0 }], deck: 10 },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(MOUNTAIN_GOD, engine.leader('south'));
  engine.asSouth().chooseCounter(FIGHT);
  assert.equal(board(engine, 'south').lifeCount, 4, 'the 8000 power Leader is not hit');
  assert.equal(board(engine, 'south').leader.power, 5000, 'the boost ends with the battle');
});

// EB05-033 Nico Robin, Character. What its printed text promises: when played,
// if its player's Leader is a Straw Hat Crew and they have at least 6 fewer
// DON!! on their field than their opponent, they draw 3, trash 2 from hand and
// may add up to 4 rested DON!! from their DON!! deck; otherwise nothing happens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const ROBIN = 'EB05-033';
const STRAW_HAT_LEADER = 'ST01-001';

function setUp(opponentDon: number) {
  return OnePieceTestEngine.create(
    { leaderCardId: STRAW_HAT_LEADER, hand: [ROBIN, 'OP13-013'], deck: 10, activeDon: 1, donDeckCount: 9 },
    { activeDon: opponentDon },
  );
}

test('EB05-033 draws 3, trashes 2 and adds up to 4 rested DON!! when 6 or more DON!! behind', () => {
  const engine = setUp(7);
  engine.asSouth().play(ROBIN);

  const south = () => engine.getView('south').players.south;
  assert.equal(south().hand.length, 4, 'one card left in hand plus three drawn');
  const [first, second] = engine.getState().players.south.hand;
  engine.asSouth().trashFromHand(first!, second!);
  assert.equal(south().trash.length, 2, 'two cards trashed');

  engine.asSouth().chooseAddDon(4);
  assert.equal(south().restedDon, 5, 'the DON!! paid for Robin plus four added rested');
  assert.equal(south().activeDon, 0);
  assert.equal(south().donDeckCount, 5);
});

test('EB05-033 does nothing when only 5 DON!! behind', () => {
  const engine = setUp(6);
  engine.asSouth().play(ROBIN);

  const south = engine.getView('south').players.south;
  assert.equal(engine.hasPendingChoice('south'), false, 'no draw, trash or DON!! prompt');
  assert.equal(south.hand.length, 1, 'no cards drawn');
  assert.equal(south.restedDon, 1, 'no DON!! added');
  assert.equal(south.donDeckCount, 9);
});

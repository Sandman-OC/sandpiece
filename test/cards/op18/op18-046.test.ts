// OP18-046 Mr.0 & Ms. All Sunday, Character. What its printed text promises:
// - when played, its player draws two cards and gives their Leader and each of
//   their Characters up to two rested DON!! each;
// - when the opponent attacks, its player may trash a card from hand to make
//   their Leader's base power 7000 for the turn, if that Leader's types include
//   Baroque Works.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-046'; // cost 9
const BW_LEADER = 'OP18-041'; // Baroque Works Leader, 5000 power
const OTHER_LEADER = 'OP13-001'; // Supernovas / Straw Hat Crew Leader, 5000 power
const KRIEG = 'OP01-066'; // no effect
const BELLAMY = 'OP01-076'; // no effect
const URASHIMA = 'OP01-092'; // 9000 power, no effect

test('OP18-046 draws 2 and gives the Leader and every Character up to 2 rested DON!! each when played', () => {
  const engine = OnePieceTestEngine.create(
    {
      hand: [CARD],
      character: [
        { cardId: KRIEG, playedOnTurn: 0 },
        { cardId: BELLAMY, playedOnTurn: 0 },
      ],
      activeDon: 9,
      deck: 5,
    },
    {},
  );
  const south = engine.asSouth();

  south.play(CARD);
  for (let i = 0; i < 4; i++) {
    const options = south.pendingDecision('effectGiveDonEachCount').steps[0];
    assert.deepEqual(options?.kind === 'chooseOption' && options.options.map((o) => o.id), ['0', '1', '2'], 'at most 2 to each');
    south.chooseAmount(2, 'effectGiveDonEachCount');
  }

  const view = south.view().players.south;
  assert.equal(view.hand.length, 2, 'draws 2');
  assert.equal(view.leader.attachedDon, 2, 'the Leader has 2 DON!!');
  assert.deepEqual(
    view.characters.filter((c) => c).map((c) => [c!.cardId, c!.attachedDon]),
    [[KRIEG, 2], [BELLAMY, 2], [CARD, 2]],
    'each Character, itself included, has 2 DON!!',
  );
  assert.equal(view.restedDon, 1, 'the 8 given came from the 9 rested to play it');
});

function opponentAttacks(leader: string) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: leader, hand: 2, character: [{ cardId: CARD, playedOnTurn: 0 }] },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(URASHIMA, engine.leader('south'));
  const south = engine.asSouth();
  south.acceptOptional();
  south.choose('effectCostTrashFromHand', [engine.getState().players.south.hand[0]!]);
  return engine;
}

test('OP18-046 may trash 1 card when the opponent attacks to make a Baroque Works Leader 7000 base power', () => {
  const engine = opponentAttacks(BW_LEADER);
  const view = engine.getView('south').players.south;
  assert.equal(view.trash.length, 1, 'one card trashed from hand');
  assert.equal(view.leader.power, 7000);
});

test('OP18-046 leaves a Leader without a Baroque Works type at its own base power', () => {
  const engine = opponentAttacks(OTHER_LEADER);
  assert.equal(engine.getView('south').players.south.leader.power, 5000);
});

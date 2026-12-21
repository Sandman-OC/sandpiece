// OP18-079 Spandam, Leader. What its printed text promises:
// - as an Activate: Main, its player may rest 2 DON!! and the Leader and trash a
//   card whose types include CP from hand to add up to one card from the top of
//   their deck to the top of their Life.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const LEADER = 'OP18-079';
const KALIFA = 'EB03-040'; // CP9, no effect
const JERRY = 'OP03-084'; // CP6, no effect
const KRIEG = 'OP01-066'; // Krieg Pirates

test('OP18-079 rests 2 DON!! and itself and trashes a CP card to add the top deck card to Life', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: LEADER, hand: [JERRY, KRIEG], activeDon: 2, deck: [KALIFA, KRIEG, KRIEG] },
    {},
  );
  const south = engine.asSouth();
  const lifeBefore = south.view().players.south.lifeCount;

  south.activateMain(LEADER);
  south.acceptOptional();
  south.chooseOption('effectAddToLifeFromDeck', '1');

  const view = south.view().players.south;
  assert.equal(view.lifeCount, lifeBefore + 1, 'one card added to Life');
  assert.equal(engine.getState().cards[engine.getState().players.south.life[0]!]!.cardId, KALIFA, 'the top deck card is now the top Life card');
  assert.deepEqual(view.trash.map((c) => c.cardId), [JERRY], 'the CP6 card was trashed, Krieg was not');
  assert.equal(view.activeDon, 0, '2 DON!! rested');
  assert.equal(view.leader.rested, true, 'the Leader was rested');
});

test('OP18-079 cannot pay without a CP card in hand', () => {
  const engine = OnePieceTestEngine.create({ leaderCardId: LEADER, hand: [KRIEG], activeDon: 2, deck: 3 }, {});
  const south = engine.asSouth();
  const lifeBefore = south.view().players.south.lifeCount;

  const attempt = south.expectFailure({ type: 'activateEffect', sourceInstanceId: south.leader(), trigger: 'activateMain' });

  assert.equal(attempt.accepted, false, 'the activation is refused');
  assert.equal(south.view().players.south.lifeCount, lifeBefore);
  assert.deepEqual(south.view().players.south.hand.map((c) => c.cardId), [KRIEG]);
});

// OP18-058, Event. What its printed text promises:
// - as a Main, its player may return one of their own Characters to hand to put
//   up to one Character of cost 4 or less, from either side, at the bottom of its
//   owner's deck;
// - as a Trigger, it runs that Main effect.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-058'; // cost 3
const BELLAMY = 'OP01-076'; // cost 2, no effect
const KRIEG = 'OP01-066'; // cost 4, no effect
const KINGDEW = 'OP02-006'; // cost 5, no effect
const CROCODILE = 'OP02-053'; // 7000 power, no effect

function offeredTargets(engine: OnePieceTestEngine, seat: 'south' | 'north') {
  const step = engine.getView(seat).decisions[0]?.steps[0];
  return step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
}

test('OP18-058 returns an own Character to hand to put a Character of cost 4 or less at the bottom of the deck', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD], activeDon: 3, character: [{ cardId: BELLAMY, playedOnTurn: 0 }] },
    {
      character: [
        { cardId: KRIEG, playedOnTurn: 0 },
        { cardId: KINGDEW, playedOnTurn: 0 },
      ],
      deck: 3,
    },
  );
  const south = engine.asSouth();

  south.play(CARD);
  south.acceptOptional();
  assert.ok(south.view().players.south.hand.some((c) => c.cardId === BELLAMY), 'Bellamy went back to hand as the cost');
  assert.deepEqual(offeredTargets(engine, 'south'), [KRIEG], 'the cost 5 Character is not offered');
  south.chooseTargets(KRIEG);

  const deck = engine.getState().players.north.deck;
  assert.equal(engine.getState().cards[deck.at(-1)!]!.cardId, KRIEG, 'Krieg is at the bottom of its owner\'s deck');
});

test('OP18-058 cannot pay with no own Character and then moves nothing', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD], activeDon: 3 },
    { character: [{ cardId: KRIEG, playedOnTurn: 0 }] },
  );
  engine.asSouth().play(CARD);
  if (engine.hasPendingChoice('south')) engine.asSouth().acceptOptional();
  assert.equal(engine.hasPendingChoice('south'), false, 'no target is asked for');
  assert.equal(engine.getView('north').players.north.characters.filter((c) => c).length, 1, 'Krieg stays');
});

test('OP18-058 runs its Main effect when revealed as a Life card', () => {
  const engine = OnePieceTestEngine.create(
    { life: [CARD, 'OP13-013'], character: [{ cardId: BELLAMY, playedOnTurn: 0 }] },
    {
      character: [
        { cardId: CROCODILE, playedOnTurn: 0 },
        { cardId: KRIEG, playedOnTurn: 0 },
      ],
      deck: 3,
    },
    { activeSeat: 'north' },
  );
  const south = engine.asSouth();

  engine.asNorth().attack(CROCODILE, engine.leader('south'));
  south.activateLifeTrigger();
  south.acceptOptional();
  assert.ok(south.view().players.south.hand.some((c) => c.cardId === BELLAMY), 'Bellamy went back to hand as the cost');
  south.chooseTargets(KRIEG);

  const deck = engine.getState().players.north.deck;
  assert.equal(engine.getState().cards[deck.at(-1)!]!.cardId, KRIEG, 'Krieg is at the bottom of its owner\'s deck');
});

// OP18-059, Event. What its printed text promises:
// - as a Main, its player may rest 1 DON!! and trash a card whose types include
//   Baroque Works from hand to draw two cards;
// - as a Counter, its player may trash a card from hand to give up to one of their
//   Leader or Characters 3000 power for the battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-059'; // cost 0
const KRIEG = 'OP01-066'; // Krieg Pirates
const CROCODILE = 'OP02-053'; // Former Baroque Works, 7000 power, no effect

test('OP18-059 rests 1 DON!! and trashes a card whose types include Baroque Works to draw 2', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD, CROCODILE, KRIEG], activeDon: 1, deck: 5 }, {});
  const south = engine.asSouth();

  south.play(CARD);
  south.acceptOptional();

  const view = south.view().players.south;
  assert.equal(view.activeDon, 0, '1 DON!! rested');
  assert.deepEqual(view.trash.map((c) => c.cardId).sort(), [CARD, CROCODILE].sort(), 'the Former Baroque Works Crocodile was trashed, Krieg was not');
  assert.ok(view.hand.some((c) => c.cardId === KRIEG));
  assert.equal(view.hand.length, 3, 'Krieg and 2 drawn cards');
});

test('OP18-059 draws nothing without a Baroque Works card in hand', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD, KRIEG], activeDon: 1, deck: 5 }, {});
  const south = engine.asSouth();

  south.play(CARD);
  if (engine.hasPendingChoice('south')) south.acceptOptional();

  const view = south.view().players.south;
  assert.deepEqual(view.hand.map((c) => c.cardId), [KRIEG], 'nothing was drawn');
  assert.equal(view.activeDon, 1, 'no DON!! was rested');
});

test('OP18-059 trashes a card as a Counter to give the Leader 3000 power', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD, KRIEG] },
    { character: [{ cardId: CROCODILE, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  const south = engine.asSouth();
  const lifeBefore = south.view().players.south.lifeCount;

  engine.asNorth().attack(CROCODILE, engine.leader('south'));
  south.chooseCounter(CARD);
  south.acceptOptional();
  south.chooseTargets(south.leader());

  const view = south.view().players.south;
  assert.equal(view.lifeCount, lifeBefore, 'the 5000 power Leader at 8000 held off the 7000 attack');
  assert.ok(view.trash.some((c) => c.cardId === KRIEG), 'Krieg was trashed to pay');
});

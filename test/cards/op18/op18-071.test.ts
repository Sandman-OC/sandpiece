// OP18-071 Trebol, Character. What its printed text promises:
// - once per turn, when one of its player's Donquixote Pirates Characters would be
//   removed from the field by an opposing effect, they may return 1 DON!! to the
//   DON!! deck instead;
// - on the opponent's turn, with a Sugar Leader, it has Blocker and 2000 more power.
// The printed text marks Sugar as a type, but no card has that type; the definition
// reads it as the Leader's name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-071'; // Donquixote Pirates, cost 5, 6000 base power
const SUGAR = 'OP10-003'; // Leader
const DICER = 'OP18-057'; // Event: rest 3 DON!! to return a cost 5 or less Character to hand
const KINGDEW = 'OP02-006'; // Whitebeard Pirates, cost 5, no effect
const URASHIMA = 'OP01-092'; // 9000 power, no effect

test('OP18-071 has Blocker and 2000 more power on the opponent\'s turn with a Sugar Leader', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: SUGAR, character: [{ cardId: CARD, playedOnTurn: 0 }] },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  assert.equal(engine.getView('south').players.south.characters[0]!.power, 8000, '6000 + 2000');

  engine.asNorth().attack(URASHIMA, engine.leader('south'));
  engine.asSouth().chooseBlocker(CARD);
  assert.equal(engine.getView('south').players.south.lifeCount, 4, 'it blocked for the Leader');
});

test('OP18-071 has neither on its own turn or without a Sugar Leader', () => {
  const own = OnePieceTestEngine.create({ leaderCardId: SUGAR, character: [{ cardId: CARD, playedOnTurn: 0 }] }, {});
  assert.equal(own.getView('south').players.south.characters[0]!.power, 6000, 'no bonus on its own turn');

  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: CARD, playedOnTurn: 0 }] },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  assert.equal(engine.getView('south').players.south.characters[0]!.power, 6000, 'no bonus with another Leader');
  engine.asNorth().attack(URASHIMA, engine.leader('south'));
  assert.equal(engine.getView('south').players.south.lifeCount, 3, 'no block was offered');
});

test('OP18-071 returns 1 DON!! instead of a Donquixote Pirates Character leaving by an opposing effect, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: CARD, playedOnTurn: 0 }], activeDon: 2, donDeckCount: 0 },
    { hand: [DICER, DICER], activeDon: 8 },
    { activeSeat: 'north' },
  );
  const north = engine.asNorth();
  const south = engine.asSouth();

  north.play(DICER);
  north.acceptOptional();
  north.chooseTargets(CARD);
  south.chooseOption('effectRemovalReplacement', 'yes');
  if (south.hasPendingChoice()) south.choose('effectReturnDon', ['active-don:0']);
  assert.ok(south.view().players.south.characters.some((c) => c?.cardId === CARD), 'Trebol stayed on the field');
  assert.equal(engine.getState().players.south.donDeckCount, 1, '1 DON!! went back instead');

  north.play(DICER);
  north.acceptOptional();
  north.chooseTargets(CARD);
  assert.equal(engine.hasPendingChoice('south'), false, 'no second replacement this turn');
  assert.ok(south.view().players.south.hand.some((c) => c.cardId === CARD), 'Trebol went back to hand');
});

test('OP18-071 does not protect a Character without the Donquixote Pirates type', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: CARD, playedOnTurn: 0 }, { cardId: KINGDEW, playedOnTurn: 0 }], activeDon: 2 },
    { hand: [DICER], activeDon: 4 },
    { activeSeat: 'north' },
  );
  const north = engine.asNorth();

  north.play(DICER);
  north.acceptOptional();
  north.chooseTargets(KINGDEW);

  assert.equal(engine.hasPendingChoice('south'), false, 'no replacement is offered');
  assert.ok(engine.getView('south').players.south.hand.some((c) => c.cardId === KINGDEW), 'Kingdew went back to hand');
});

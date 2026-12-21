// OP18-054 Mr.8 & Ms. Monday, Character. What its printed text promises:
// - with at least one DON!! given to it, it has 1000 more power;
// - once per turn, on the opponent's turn, when an opponent's effect would remove
//   one of its player's Characters whose types include Baroque Works from the
//   field, its player may trash a card from hand instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-054'; // Baroque Works, cost 2, 3000 base power
const BELLAMY = 'OP01-076'; // Dressrosa, cost 2, no effect
const BOUNCER = 'OP18-055'; // On Play: return an opposing Character of cost 2 or less to hand

test('OP18-054 has 1000 more power with a DON!! given', () => {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: CARD, playedOnTurn: 0 }], activeDon: 1 }, {});
  engine.asSouth().attachDon(CARD, 1);
  assert.equal(engine.getView('south').players.south.characters[0]!.power, 5000, '3000 + 1000 for the DON!! + 1000');
});

test('OP18-054 trashes a card from hand instead of a Baroque Works Character leaving, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    { hand: 2, character: [{ cardId: CARD, playedOnTurn: 0 }] },
    { hand: [BOUNCER, BOUNCER], activeDon: 6 },
    { activeSeat: 'north' },
  );
  const north = engine.asNorth();
  const south = engine.asSouth();

  north.play(BOUNCER);
  north.chooseTargets(CARD);
  south.chooseOption('effectRemovalReplacement', 'yes');
  south.trashFromHand(engine.getState().players.south.hand[0]!);

  let view = south.view().players.south;
  assert.equal(view.characters[0]?.cardId, CARD, 'Mr.8 stayed on the field');
  assert.equal(view.hand.length, 1, 'a card was trashed from hand instead');
  assert.equal(view.trash.length, 1);

  north.play(BOUNCER);
  north.chooseTargets(CARD);
  assert.equal(south.hasPendingChoice(), false, 'the replacement is not offered a second time this turn');
  view = south.view().players.south;
  assert.equal(view.characters.filter((c) => c).length, 0, 'Mr.8 went back to hand');
  assert.equal(view.hand.length, 2);
});

test('OP18-054 does not protect a Character without a Baroque Works type', () => {
  const engine = OnePieceTestEngine.create(
    { hand: 2, character: [{ cardId: CARD, playedOnTurn: 0 }, { cardId: BELLAMY, playedOnTurn: 0 }] },
    { hand: [BOUNCER], activeDon: 3 },
    { activeSeat: 'north' },
  );
  engine.asNorth().play(BOUNCER);
  engine.asNorth().chooseTargets(BELLAMY);
  assert.equal(engine.hasPendingChoice('south'), false, 'no replacement is offered');
  assert.deepEqual(engine.getView('south').players.south.characters.filter((c) => c).map((c) => c!.cardId), [CARD]);
});

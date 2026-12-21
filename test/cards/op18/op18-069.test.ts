// OP18-069 Sodomu & Gomora, Character. What its printed text promises:
// - when one of its player's The Franky Family Characters would be K.O.'d, they may
//   return 1 DON!! to the DON!! deck and rest this Character instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-069';
const KIWI_MOZU = 'OP03-061'; // The Franky Family, 4000 power, no effect
const BELLAMY = 'OP01-076'; // Dressrosa, 4000 power, no effect
const KRIEG = 'OP01-066'; // 6000 power, no effect

function setUp(target: string, guardRested = false) {
  return OnePieceTestEngine.create(
    {
      character: [
        { cardId: CARD, playedOnTurn: 0, rested: guardRested },
        { cardId: target, playedOnTurn: 0, rested: true },
      ],
      activeDon: 1,
      donDeckCount: 0,
    },
    { character: [{ cardId: KRIEG, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
}

test('OP18-069 returns 1 DON!! and rests itself instead of a Franky Family Character being K.O.d', () => {
  const engine = setUp(KIWI_MOZU);
  const south = engine.asSouth();

  engine.asNorth().attack(KRIEG, KIWI_MOZU);
  south.chooseOption('battleKoReplacement', 'yes');

  const view = south.view().players.south;
  assert.ok(view.characters.some((c) => c?.cardId === KIWI_MOZU), 'Kiwi & Mozu stayed on the field');
  assert.equal(view.characters.find((c) => c?.cardId === CARD)?.rested, true, 'Sodomu & Gomora was rested');
  assert.equal(engine.getState().players.south.donDeckCount, 1, '1 DON!! went back to the DON!! deck');
});

test('OP18-069 does not protect a Character without The Franky Family type', () => {
  const engine = setUp(BELLAMY);
  const south = engine.asSouth();

  engine.asNorth().attack(KRIEG, BELLAMY);

  assert.equal(engine.hasPendingChoice('south'), false, 'no replacement is offered');
  assert.ok(south.view().players.south.trash.some((c) => c.cardId === BELLAMY), 'Bellamy was K.O.d');
  assert.equal(engine.getState().players.south.donDeckCount, 0);
});

test('OP18-069 cannot replace the K.O. while it is already rested', () => {
  const engine = setUp(KIWI_MOZU, true);
  const south = engine.asSouth();

  engine.asNorth().attack(KRIEG, KIWI_MOZU);

  assert.equal(engine.hasPendingChoice('south'), false, 'no replacement is offered');
  assert.ok(south.view().players.south.trash.some((c) => c.cardId === KIWI_MOZU), 'Kiwi & Mozu was K.O.d');
  assert.equal(engine.getState().players.south.donDeckCount, 0);
});

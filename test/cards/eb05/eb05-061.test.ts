// EB05-061 Nami, Character. What its printed text promises:
// - once per turn, when the opponent would remove one of her player's
//   Characters with 6000 base power or less from the field, they may take the
//   top card of their Life into hand instead;
// - when played, her player may play up to 1 red Character of cost 2 or less
//   from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const NAMI = 'EB05-061';
const SAI = 'OP01-012'; // red, cost 2, 4000 power
const HIGUMA = 'OP13-013'; // red, cost 1
const WIRE = 'OP01-053'; // green, cost 2
const CHOPPER = 'EB01-006'; // red, cost 3
const ULTI = 'EB05-032'; // 6000 power
const CROCUS = 'EB01-041'; // 8000 power
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power

test('EB05-061 On Play offers only red Characters of cost 2 or less from hand', () => {
  const engine = OnePieceTestEngine.create({ hand: [NAMI, SAI, HIGUMA, WIRE, CHOPPER], activeDon: 3 }, {});
  engine.asSouth().play(NAMI);

  const step = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a play choice, got ${step?.kind}`);
  const offered = step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId);
  assert.deepEqual(offered.sort(), [SAI, HIGUMA].sort(), 'the green Wire and the cost 3 Chopper are left out');

  engine.asSouth().choosePlay(SAI);
  const south = engine.getView('south').players.south;
  assert.ok(south.characters.some((c) => c?.cardId === SAI));
  assert.equal(south.activeDon, 0, 'Sai is played for free');
});

test('EB05-061 swaps the top Life card for a battle K.O. of a 6000 power Character, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    { character: [NAMI, { cardId: ULTI, rested: true }, { cardId: SAI, rested: true }], life: [CROCUS, HIGUMA, HIGUMA] },
    { character: [{ cardId: CROCUS, playedOnTurn: 0 }, { cardId: MOUNTAIN_GOD, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(CROCUS, engine.findCardInZone('south', 'character', ULTI));
  engine.resolveDecision('battleKoReplacement', { optionId: 'yes' }, 'south');

  let south = engine.getView('south').players.south;
  assert.ok(south.characters.some((c) => c?.cardId === ULTI), 'Ulti stays');
  assert.deepEqual(south.hand.map((c) => c.cardId), [CROCUS], 'the top Life card is taken into hand');
  assert.equal(south.lifeCount, 2);

  engine.asNorth().attack(MOUNTAIN_GOD, engine.findCardInZone('south', 'character', SAI));
  engine.asSouth().chooseCounter();
  assert.equal(engine.hasPendingChoice('south'), false, 'no second swap this turn');
  south = engine.getView('south').players.south;
  assert.ok(south.trash.some((c) => c.cardId === SAI), 'Sai is K.O.d');
  assert.equal(south.lifeCount, 2);
});

test('EB05-061 does not protect a Character with more than 6000 base power', () => {
  const engine = OnePieceTestEngine.create(
    { character: [NAMI, { cardId: CROCUS, rested: true }], life: 3 },
    { character: [{ cardId: CROCUS, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(CROCUS, engine.findCardInZone('south', 'character', CROCUS));
  assert.equal(engine.hasPendingChoice('south'), false, 'no swap is offered');
  const south = engine.getView('south').players.south;
  assert.ok(south.trash.some((c) => c.cardId === CROCUS), 'Crocus is K.O.d');
  assert.equal(south.lifeCount, 3);
});

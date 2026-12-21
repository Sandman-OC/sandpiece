// EB05-046 Yamato, Character. What its printed text promises:
// - while the opponent has a Character of 8000 base power or more, Yamato has
//   Blocker and +3000 power;
// - when the opponent attacks, its player may trash 1 card from hand; if they
//   then have 10 or more cards in trash, their Leader's base power is 7000 for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const YAMATO = 'EB05-046';
const CROCUS = 'EB01-041'; // 8000 base power
const ULTI = 'EB05-032'; // 6000 base power
const HIGUMA = 'OP13-013';

const yamato = (engine: OnePieceTestEngine) =>
  engine.getView('south').players.south.characters.find((c) => c?.cardId === YAMATO);

test('EB05-046 has Blocker and 8000 power while the opponent has an 8000 base power Character', () => {
  const engine = OnePieceTestEngine.create(
    { character: [YAMATO] },
    { character: [{ cardId: CROCUS, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  assert.equal(yamato(engine)?.power, 8000);

  engine.asNorth().attack(CROCUS, engine.leader('south'));
  engine.asSouth().chooseBlocker(YAMATO);
  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, 4, 'Yamato took the attack');
  assert.ok(south.trash.some((c) => c.cardId === YAMATO), 'and lost it, 8000 against 8000');
});

test('EB05-046 has neither Blocker nor the boost against a 6000 base power Character', () => {
  const engine = OnePieceTestEngine.create(
    { character: [YAMATO] },
    { character: [{ cardId: ULTI, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  assert.equal(yamato(engine)?.power, 5000);

  engine.asNorth().attack(ULTI, engine.leader('south'));
  assert.equal(engine.hasPendingChoice('south'), false, 'no block is offered');
  assert.equal(engine.getView('south').players.south.lifeCount, 3);
});

function trashOneOnAttack(trashBefore: number) {
  const engine = OnePieceTestEngine.create(
    { character: [YAMATO], hand: [HIGUMA], trash: trashBefore },
    { character: [{ cardId: ULTI, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(ULTI, engine.leader('south'));
  engine.asSouth().acceptOptional();
  assert.equal(engine.getView('south').players.south.trash.length, trashBefore + 1, 'one card trashed from hand');
  return engine;
}

test('EB05-046 makes the Leader 7000 base power for the turn when the trash reaches 10', () => {
  const engine = trashOneOnAttack(9);
  const south = engine.getView('south').players.south;
  assert.equal(south.leader.power, 7000);
  assert.equal(south.lifeCount, 4, 'a 6000 attack no longer gets through');
  engine.asNorth().endTurn();
  assert.equal(engine.getView('south').players.south.leader.power, 5000, 'only for that turn');
});

test('EB05-046 leaves the Leader at 5000 when the trash holds only 9 after paying', () => {
  const engine = trashOneOnAttack(8);
  const south = engine.getView('south').players.south;
  assert.equal(south.leader.power, 5000);
  assert.equal(south.lifeCount, 3);
});

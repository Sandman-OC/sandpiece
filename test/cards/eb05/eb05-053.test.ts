// EB05-053 Charlotte Praline, Character. What its printed text promises:
// - once per turn when she attacks, if the opponent holds 9 or more cards, her
//   player may put up to 1 card from hand on top of their Life;
// - [Trigger]: her player may trash 1 card from hand; then, if they have 2 or
//   fewer Life cards, she is played.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const PRALINE = 'EB05-053';
const ULTI = 'EB05-032';
const HIGUMA = 'OP13-013';

function attackWithPraline(northHandSize: number) {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: PRALINE, playedOnTurn: 0 }], hand: [ULTI, HIGUMA] },
    { hand: Array(northHandSize).fill(HIGUMA) },
  );
  engine.asSouth().attack(PRALINE, engine.leader('north'));
  return engine;
}

test('EB05-053 attacking into a 9-card hand puts a card from hand on top of Life', () => {
  const engine = attackWithPraline(9);
  engine.asSouth().chooseTargets(ULTI);

  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, 5, '4 Life plus the added card');
  assert.deepEqual(south.hand.map((c) => c.cardId), [HIGUMA]);
  const topLife = engine.getState().players.south.life[0]!;
  assert.equal(engine.getState().cards[topLife]?.cardId, ULTI, 'Ulti is the top Life card');
});

test('EB05-053 does nothing when the opponent holds only 8 cards', () => {
  const engine = attackWithPraline(8);
  assert.equal(engine.hasPendingChoice('south'), false, 'no card is offered');
  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, 4);
  assert.equal(south.hand.length, 2);
});

function takeTriggerWithLife(lifeBefore: number) {
  const engine = OnePieceTestEngine.create(
    { life: [PRALINE, ...Array(lifeBefore - 1).fill(HIGUMA)], hand: [ULTI] },
    { character: [{ cardId: ULTI, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(ULTI, engine.leader('south'));
  engine.asSouth().chooseCounter();
  engine.asSouth().activateLifeTrigger();
  // Ulti is the only card in hand, so accepting the cost trashes it.
  engine.asSouth().acceptOptional();
  return engine.getView('south').players.south;
}

test('EB05-053 [Trigger] trashes a card and plays Praline when 2 Life cards remain', () => {
  const south = takeTriggerWithLife(3);
  assert.equal(south.lifeCount, 2);
  assert.ok(south.trash.some((c) => c.cardId === ULTI), 'the cost is paid');
  assert.ok(south.characters.some((c) => c?.cardId === PRALINE), 'Praline is played');
});

test('EB05-053 [Trigger] does not play Praline when 3 Life cards remain', () => {
  const south = takeTriggerWithLife(4);
  assert.equal(south.lifeCount, 3);
  assert.ok(!south.characters.some((c) => c?.cardId === PRALINE), 'Praline is not played');
});

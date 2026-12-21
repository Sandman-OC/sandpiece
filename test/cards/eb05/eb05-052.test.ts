// EB05-052 Gloriosa, Character. What its printed text promises:
// - while on the field, its player may trash it instead of taking damage (the
//   engine has no damage replacement, so this part is not defined or tested);
// - its [Trigger] draws 2 cards and then trashes 1 card from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const GLORIOSA = 'EB05-052';
const ULTI = 'EB05-032';
const CROCUS = 'EB01-041';
const MOUNTAIN_GOD = 'EB01-018';
const HIGUMA = 'OP13-013';

test('EB05-052 [Trigger] draws 2 cards, then its player trashes 1 of their choice', () => {
  const engine = OnePieceTestEngine.create(
    { life: [GLORIOSA, HIGUMA], hand: [ULTI], deck: [CROCUS, MOUNTAIN_GOD, HIGUMA, HIGUMA] },
    { character: [{ cardId: ULTI, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(ULTI, engine.leader('south'));
  engine.asSouth().chooseCounter();
  engine.asSouth().activateLifeTrigger();

  const hand = () => engine.getView('south').players.south.hand.map((c) => c.cardId);
  assert.deepEqual(hand().sort(), [ULTI, CROCUS, MOUNTAIN_GOD].sort(), 'the top 2 deck cards are drawn');
  engine.asSouth().trashFromHand(CROCUS);

  const south = engine.getView('south').players.south;
  assert.deepEqual(hand().sort(), [ULTI, MOUNTAIN_GOD].sort(), 'only 1 card is trashed');
  assert.ok(south.trash.some((c) => c.cardId === CROCUS));
  assert.equal(south.deckCount, 2);
});

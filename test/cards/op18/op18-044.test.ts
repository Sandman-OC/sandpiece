// OP18-044 Mr.Beans & Miss.Katherina, Character. What its printed text promises:
// - with at least one DON!! given to it, it has 1000 more power;
// - when played, its player draws one card and then trashes one card from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-044'; // 4000 base power
const KRIEG = 'OP01-066'; // no effect

test('OP18-044 has 1000 more power with a DON!! given, on top of the DON!! itself', () => {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: CARD, playedOnTurn: 0 }], activeDon: 1 }, {});
  const south = engine.asSouth();
  const card = () => south.view().players.south.characters.find((c) => c?.cardId === CARD)!;
  assert.equal(card().power, 4000, 'no bonus without DON!!');

  south.attachDon(CARD, 1);

  assert.equal(card().power, 6000, '4000 + 1000 for the DON!! + 1000 from its effect');
});

test('OP18-044 draws 1 then trashes 1 from hand when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD, KRIEG], deck: [KRIEG, KRIEG, KRIEG], activeDon: 3 }, {});
  const south = engine.asSouth();
  const deckBefore = south.view().players.south.deckCount;

  south.play(CARD);
  const choice = south.pendingDecision('effectTrashFromHandSelection').steps[0];
  assert.equal(choice?.kind === 'selectEntity' && choice.candidates.length, 2, 'the kept Krieg and the drawn card are offered');
  south.trashFromHand(engine.getState().players.south.hand[0]!);

  const view = south.view().players.south;
  assert.equal(view.deckCount, deckBefore - 1, 'draws 1');
  assert.equal(view.hand.length, 1, 'one card left in hand');
  assert.deepEqual(view.trash.map((c) => c.cardId), [KRIEG], 'one card trashed');
});

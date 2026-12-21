// EB05-042 Shinobu, Character. What its printed text promises: when played, its
// player draws 2 cards and then trashes 2 cards from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const SHINOBU = 'EB05-042';
const CROCUS = 'EB01-041';
const HIGUMA = 'OP13-013';

test('EB05-042 draws 2 and trashes 2 from hand', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [SHINOBU, CROCUS], deck: [HIGUMA, HIGUMA, CROCUS], activeDon: 4 },
    {},
  );
  engine.asSouth().play(SHINOBU);

  const trash = engine.pendingDecision('effectTrashFromHandSelection', 'south');
  const step = trash.steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a hand choice, got ${step?.kind}`);
  assert.equal(engine.getView('south').players.south.hand.length, 3, 'Crocus plus the two drawn');
  const higumas = engine.getState().players.south.hand.filter((id) => engine.getState().cards[id]!.cardId === HIGUMA);
  assert.equal(higumas.length, 2, 'the top two cards were drawn');
  engine.asSouth().trashFromHand(...higumas);

  const south = engine.getView('south').players.south;
  assert.deepEqual(south.hand.map((c) => c.cardId), [CROCUS]);
  assert.deepEqual(south.trash.map((c) => c.cardId), [HIGUMA, HIGUMA]);
  assert.equal(south.deckCount, 1);
});

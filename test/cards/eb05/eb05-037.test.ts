// EB05-037 Black Maria, Character. What its printed text promises: when played,
// its player looks at the top 3 of their deck, may add 1 Animal Kingdom Pirates
// card from them to hand, and puts the rest at the bottom of the deck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const BLACK_MARIA = 'EB05-037';
const FOURTRICKS = 'EB01-025'; // Animal Kingdom Pirates
const HIGUMA = 'OP13-013'; // not Animal Kingdom Pirates
const CROCUS = 'EB01-041'; // not Animal Kingdom Pirates, fourth from the top

test('EB05-037 adds an Animal Kingdom Pirates card from the top 3 and puts the rest at the bottom', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [BLACK_MARIA], deck: [HIGUMA, FOURTRICKS, HIGUMA, CROCUS], activeDon: 1 },
    {},
  );
  engine.asSouth().play(BLACK_MARIA);

  const step = engine.pendingDecision('effectSearchSelection', 'south').steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a card choice, got ${step?.kind}`);
  const state = engine.getState();
  const legal = step.candidates.filter((c) => c.legal).map((c) => state.cards[c.ref.id]!.cardId);
  assert.deepEqual(legal, [FOURTRICKS], 'the two Higuma cannot be taken');

  engine.asSouth().chooseSearch(FOURTRICKS);
  const order = engine.getState().promptQueue.find((p) => p.status === 'pending');
  if (order?.kind !== 'choice') assert.fail('expected the order of the rest');
  engine.resolveDecision('effectSearchRemainderOrder', { selectedIds: order.options.map((o) => o.id) }, 'south');

  const after = engine.getState();
  const cardIds = (ids: string[]) => ids.map((id) => after.cards[id]!.cardId);
  assert.deepEqual(cardIds(after.players.south.hand), [FOURTRICKS]);
  assert.deepEqual(cardIds(after.players.south.deck), [CROCUS, HIGUMA, HIGUMA], 'Crocus is now on top, the two Higuma under it');
});

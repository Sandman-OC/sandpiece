// OP18-061 Iceburg, Character. What its printed text promises:
// - when played, its player looks at the top five cards of their deck, may reveal
//   up to two cards that are Stages or have the Water Seven type and add them to
//   hand, then puts the rest at the bottom of the deck in any order.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-061'; // cost 2
const DRUM_KINGDOM = 'OP08-020'; // Stage, Drum Kingdom type
const KIWI_MOZU = 'OP03-061'; // Character, Water Seven type
const KRIEG = 'OP01-066'; // Krieg Pirates
const BELLAMY = 'OP01-076'; // Dressrosa
const MARCO = 'OP01-023';

test('OP18-061 adds up to 2 Stage or Water Seven cards from the top 5 to hand', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD], activeDon: 2, deck: [KRIEG, DRUM_KINGDOM, BELLAMY, KIWI_MOZU, MARCO, KRIEG] },
    {},
  );
  const south = engine.asSouth();

  south.play(CARD);
  const step = south.pendingDecision('effectSearchSelection').steps[0];
  const offered = step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
  assert.deepEqual(new Set(offered), new Set([DRUM_KINGDOM, KIWI_MOZU]), 'only the Stage and the Water Seven Character may be taken');
  south.chooseSearch(DRUM_KINGDOM, KIWI_MOZU);
  if (south.hasPendingChoice()) {
    const order = south.pendingDecision('effectSearchRemainderOrder').steps[0];
    south.orderCards('effectSearchRemainderOrder', order?.kind === 'orderItems' ? order.candidates.map((c) => c.ref.id) : []);
  }

  const view = south.view().players.south;
  assert.deepEqual(view.hand.map((c) => c.cardId).sort(), [DRUM_KINGDOM, KIWI_MOZU].sort());
  const deck = engine.getState().players.south.deck.map((id) => engine.getState().cards[id]!.cardId);
  assert.equal(deck[0], KRIEG, 'the sixth card is now on top');
  assert.deepEqual(deck.slice(1).sort(), [BELLAMY, KRIEG, MARCO].sort(), 'the other 3 looked at went to the bottom');
});

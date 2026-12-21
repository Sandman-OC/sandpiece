// OP18-049 Mr.2.Bon.Kurei(Bentham), Character. What its printed text promises:
// - when played, its player looks at the top five cards of their deck, may add one
//   whose types include Baroque Works to hand, and puts the rest at the bottom;
// - then gives up to one rested DON!! to their Leader or one of their Characters.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-049'; // cost 5
const CROCODILE = 'OP02-053'; // Former Baroque Works
const ACCELEGATOR = 'OP18-043'; // Baroque Works
const KRIEG = 'OP01-066'; // Krieg Pirates
const BELLAMY = 'OP01-076'; // Dressrosa
const URASHIMA = 'OP01-092'; // sixth card, not looked at

function legalCards(engine: OnePieceTestEngine, step: ReturnType<OnePieceTestEngine['getView']>['decisions'][number]['steps'][number] | undefined) {
  return step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
}

test('OP18-049 adds a Baroque Works card from the top 5 and gives a rested DON!!', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD], deck: [KRIEG, CROCODILE, BELLAMY, ACCELEGATOR, KRIEG, URASHIMA], activeDon: 5 },
    {},
  );
  const south = engine.asSouth();

  south.play(CARD);
  const search = south.pendingDecision('effectSearchSelection');
  assert.deepEqual(legalCards(engine, search.steps[0]), [CROCODILE, ACCELEGATOR], 'only the two Baroque Works cards may be taken');
  south.chooseSearch(ACCELEGATOR);
  const order = south.pendingDecision('effectSearchRemainderOrder').steps[0];
  south.orderCards('effectSearchRemainderOrder', order?.kind === 'orderItems' ? order.candidates.map((c) => c.ref.id) : []);

  south.chooseAmount(1);
  south.chooseTargets(engine.leader('south'));

  const view = south.view().players.south;
  assert.deepEqual(view.hand.map((c) => c.cardId), [ACCELEGATOR]);
  const deck = engine.getState().players.south.deck.map((id) => engine.getState().cards[id]!.cardId);
  assert.equal(deck[0], URASHIMA, 'the unseen sixth card is now on top');
  assert.equal(deck.length, 5, 'the other four went to the bottom');
  assert.equal(view.leader.attachedDon, 1, 'the Leader has the given DON!!');
  assert.equal(view.restedDon, 4, 'one of the five rested DON!! was given');
});

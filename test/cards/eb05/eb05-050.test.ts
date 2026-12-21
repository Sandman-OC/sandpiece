// EB05-050 Atlas, Character. What its printed text promises: when played, its
// player looks at the top 4 of their deck, may add 1 card with the Wisdom
// attribute from them to hand, and puts the rest at the bottom. Its [Trigger]
// runs that same effect when it is taken from Life.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const ATLAS = 'EB05-050';
const HIGUMA = 'OP13-013'; // Slash
const CROCUS = 'EB01-041'; // Wisdom
const ULTI = 'EB05-032'; // Strike, 6000 power
const URASHIMA = 'OP01-092'; // Strike
const COMPOTE = 'EB01-055'; // Wisdom, fifth from the top
const DECK = [HIGUMA, CROCUS, ULTI, URASHIMA, COMPOTE];

function searchOffers(engine: OnePieceTestEngine) {
  const step = engine.pendingDecision('effectSearchSelection', 'south').steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a card choice, got ${step?.kind}`);
  return step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId);
}

function takeCrocusAndOrderRest(engine: OnePieceTestEngine) {
  engine.asSouth().chooseSearch(CROCUS);
  const order = engine.getState().promptQueue.find((p) => p.status === 'pending');
  if (order?.kind !== 'choice') assert.fail('expected the order of the rest');
  engine.resolveDecision('effectSearchRemainderOrder', { selectedIds: order.options.map((o) => o.id) }, 'south');
  const state = engine.getState();
  assert.ok(state.players.south.hand.some((id) => state.cards[id]!.cardId === CROCUS), 'Crocus added to hand');
  assert.equal(state.cards[state.players.south.deck[0]!]!.cardId, COMPOTE, 'the other three went to the bottom');
}

test('EB05-050 when played adds a Wisdom card from the top 4', () => {
  const engine = OnePieceTestEngine.create({ hand: [ATLAS], deck: DECK, activeDon: 1 }, {});
  engine.asSouth().play(ATLAS);
  assert.deepEqual(searchOffers(engine), [CROCUS], 'Compote is fifth, the others are not Wisdom');
  takeCrocusAndOrderRest(engine);
});

test('EB05-050 [Trigger] runs the same search when taken from Life', () => {
  const engine = OnePieceTestEngine.create(
    { life: [ATLAS, HIGUMA], deck: DECK },
    { character: [{ cardId: ULTI, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(ULTI, engine.leader('south'));
  engine.asSouth().activateLifeTrigger();
  assert.deepEqual(searchOffers(engine), [CROCUS]);
  takeCrocusAndOrderRest(engine);
});

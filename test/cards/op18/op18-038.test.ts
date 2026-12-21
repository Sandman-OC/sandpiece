// OP18-038, an Event. What its printed text promises:
// - Main: look at the top 5 cards of the deck, reveal up to 1 Sogeking or
//   Straw Hat Crew type card and add it to hand, and put the rest at the bottom;
// - Trigger: draw 1 card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const FLAG = 'OP18-038';
const MOMOO = 'OP03-035'; // East Blue
const USOPP = 'OP02-028'; // Straw Hat Crew
const SOGEKING = 'EB02-024'; // named Sogeking, Sniper Island type
const MOUNTAIN_GOD = 'EB01-018';
const KIWI_MOZU = 'OP03-061';
const JINBE = 'OP09-067'; // Straw Hat Crew, sixth from the top

test('OP18-038 adds a Sogeking or Straw Hat Crew card from the top 5 to hand and puts the rest at the bottom', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [FLAG], activeDon: 1, deck: [MOMOO, USOPP, SOGEKING, MOUNTAIN_GOD, KIWI_MOZU, JINBE] },
    {},
  );
  engine.play(FLAG, 'south');
  const step = engine.pendingDecision('effectSearchSelection', 'south').steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a card pick, got ${step?.kind}`);
  const cardOf = (id: string) => engine.getState().cards[id]!.cardId;
  assert.equal(step.candidates.length, 5, 'five cards are looked at');
  assert.deepEqual(
    step.candidates.filter((c) => c.legal).map((c) => cardOf(c.ref.id)).sort(),
    [SOGEKING, USOPP].sort(),
    'only Sogeking and the Straw Hat Crew card can be taken',
  );
  const sogeking = step.candidates.find((c) => cardOf(c.ref.id) === SOGEKING)!.ref.id;
  engine.resolveDecision('effectSearchSelection', { selectedIds: [sogeking] }, 'south');

  const order = engine.pendingDecision('effectSearchRemainderOrder', 'south').steps[0];
  if (order?.kind !== 'orderItems') assert.fail(`expected the remainder order, got ${order?.kind}`);
  const bottomOrder = order.candidates.map((c) => c.ref.id);
  engine.resolveDecision('effectSearchRemainderOrder', { selectedIds: bottomOrder }, 'south');

  const south = engine.getView('south').players.south;
  assert.ok(south.hand.some((c) => c.cardId === SOGEKING), 'Sogeking was added to hand');
  const deck = engine.getState().players.south.deck;
  assert.equal(cardOf(deck[0]!), JINBE, 'the sixth card is now on top');
  assert.deepEqual(deck.slice(-4), bottomOrder, 'the other 4 are at the bottom in the chosen order');
  assert.deepEqual(bottomOrder.map(cardOf).sort(), [MOMOO, USOPP, MOUNTAIN_GOD, KIWI_MOZU].sort());
});

test('OP18-038 Trigger draws 1 card', () => {
  const engine = OnePieceTestEngine.create({ life: [FLAG], hand: 0 }, {}, { activeSeat: 'north' });
  engine.declareAttack(engine.leader('north'), engine.leader('south'), 'north');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'south');
  const south = engine.getView('south').players.south;
  assert.equal(south.hand.length, 1, 'one card drawn');
  assert.ok(!south.hand.some((c) => c.cardId === FLAG), 'the drawn card is not the Trigger card');
});

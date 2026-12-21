// P-162 Mr.Prince, Character. What its printed text promises:
// - it also counts as a card named Sanji;
// - when played, its player looks at the top 5 cards of their deck, may add one
//   Alabasta-type card among them to hand, and puts the others on the bottom in
//   an order they choose; then they trash 1 card from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const PRINCE = 'P-162';
const ZORO = 'ST14-013'; // a second hand card, no effect
const PUDDING = 'OP03-112'; // when played, may take a Sanji or Big Mom Pirates card from the top 4
// Alabasta-type cards: ST37-010, ST37-002 and ST37-003; the rest are not.
const DECK = ['ST37-010', 'ST01-010', 'ST37-002', 'ST02-012', 'ST01-008', 'ST37-003', 'ST37-005'];

test('P-162 takes 1 Alabasta card from the top 5, sends the rest to the bottom in order, then trashes 1', () => {
  const engine = OnePieceTestEngine.create({ hand: [PRINCE, ZORO], deck: DECK, activeDon: 1 }, {});
  const deck = engine.getState().players.south.deck;
  const [koza, franky, usopp, bepo, robin, sixth, seventh] = deck as [string, string, string, string, string, string, string];
  const zoro = engine.findCardInZone('south', 'hand', ZORO);

  engine.playCard(PRINCE, 'south');
  const pick = engine.pendingDecision('effectSearchSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a card pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [koza, franky, usopp, bepo, robin], 'only the top 5 are looked at');
  assert.deepEqual(
    pick.candidates.filter((c) => c.legal).map((c) => c.ref.id),
    [koza, usopp],
    'only the Alabasta cards can be taken',
  );
  assert.equal(pick.max, 1);
  engine.resolveDecision('effectSearchSelection', { selectedIds: [usopp] }, 'south');

  const order = [robin, bepo, franky, koza];
  engine.resolveDecision('effectSearchRemainderOrder', { selectedIds: order }, 'south');
  assert.deepEqual(engine.getState().players.south.deck, [sixth, seventh, ...order], 'the other 4 go to the bottom in the chosen order');

  engine.resolveDecision('effectTrashFromHandSelection', { selectedIds: [zoro] }, 'south');
  const south = engine.getState().players.south;
  assert.deepEqual(south.hand, [usopp]);
  assert.deepEqual(south.trash, [zoro]);
});

test('P-162 counts as Sanji for an effect that looks for that name', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [PUDDING], deck: [PRINCE, 'ST01-010', 'ST02-012', 'ST01-008', 'ST37-010'], activeDon: 1 },
    {},
  );
  const prince = engine.getState().players.south.deck[0]!;

  engine.playCard(PUDDING, 'south');
  const pick = engine.pendingDecision('effectSearchSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a card pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id), [prince], 'only Mr.Prince qualifies');
});

// ST37-010 Koza, Character. What its printed text promises:
// - when played, its player draws 1 card and then trashes 1 from hand;
// - when K.O.d, the opponent trashes 1 card of their own choosing from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const KOZA = 'ST37-010';
const ZORO = 'ST14-013'; // a second hand card with a counter value, no effect
const DECK = ['ST01-010', 'ST02-012', 'ST01-008'];

test('ST37-010 draws 1 and then trashes 1 chosen card when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [KOZA, ZORO], deck: DECK, activeDon: 2 }, {});
  const topCard = engine.getState().players.south.deck[0]!;
  const zoro = engine.findCardInZone('south', 'hand', ZORO);

  engine.playCard(KOZA, 'south');
  const south = engine.getState().players.south;
  assert.ok(south.hand.includes(topCard), 'the top card is drawn');

  const discard = engine.pendingDecision('effectTrashFromHandSelection', 'south').steps[0];
  if (discard?.kind !== 'selectEntity') assert.fail(`expected a hand pick, got ${discard?.kind}`);
  assert.equal(discard.candidates.length, 2, 'both hand cards can be chosen');
  engine.resolveDecision('effectTrashFromHandSelection', { selectedIds: [zoro] }, 'south');

  const after = engine.getState().players.south;
  assert.deepEqual(after.trash, [zoro], 'only the chosen card is trashed');
  assert.deepEqual(after.hand, [topCard]);
});

test('ST37-010 makes the opponent trash 1 card of their choice when K.O.d, and leaves its own hand alone', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: KOZA, playedOnTurn: 0, rested: true }], hand: [ZORO] },
    { hand: 2, deck: 10 },
  );
  const koza = engine.findCardInZone('south', 'character', KOZA);

  engine.endTurn('south');
  // North drew 1 for the turn and holds 3 cards; its 5000-power Leader K.O.s the 3000-power Koza.
  engine.asNorth().attack(engine.leader('north'), koza);
  engine.asSouth().chooseCounter();
  assert.ok(engine.getState().players.south.trash.includes(koza), 'Koza is K.O.d');
  assert.equal(engine.getState().players.north.hand.length, 3);

  const discard = engine.pendingDecision('effectTrashFromHandSelection', 'north').steps[0];
  if (discard?.kind !== 'selectEntity') assert.fail(`expected north to pick, got ${discard?.kind}`);
  const chosen = discard.candidates[2]!.ref.id;
  engine.resolveDecision('effectTrashFromHandSelection', { selectedIds: [chosen] }, 'north');

  const north = engine.getState().players.north;
  assert.deepEqual(north.trash, [chosen], 'north trashes exactly the card it chose');
  assert.equal(north.hand.length, 2);
  assert.equal(engine.getState().players.south.hand.length, 1, "Koza's player keeps their hand");
});

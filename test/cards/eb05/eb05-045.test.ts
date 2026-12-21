// EB05-045 Ms. Monday, Character. What its printed text promises:
// - when played, its player K.O.s up to 1 of their own Characters whose type
//   includes Baroque Works (Ms. Monday herself qualifies);
// - when it is K.O.'d, its player looks at the top 3 of their deck, may add 1
//   card whose type includes Baroque Works to hand, and trashes the rest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const MS_MONDAY = 'EB05-045';
const MS_WEDNESDAY = 'ST38-002'; // Baroque Works
const MR1 = 'OP01-083'; // Baroque Works
const HIGUMA = 'OP13-013'; // not Baroque Works
const CROCUS = 'EB01-041'; // fourth card of the deck

function legalCardIds(engine: OnePieceTestEngine, intent: 'effectTargetSelection' | 'effectSearchSelection') {
  const step = engine.pendingDecision(intent, 'south').steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a card choice, got ${step?.kind}`);
  return step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId);
}

test('EB05-045 K.O.s one of its own Baroque Works Characters, then its K.O. adds a Baroque Works card and trashes the rest', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [MS_MONDAY], character: [MS_WEDNESDAY, HIGUMA], deck: [HIGUMA, MR1, HIGUMA, CROCUS], activeDon: 2 },
    {},
  );
  engine.asSouth().play(MS_MONDAY);
  assert.deepEqual(legalCardIds(engine, 'effectTargetSelection').sort(), [MS_MONDAY, MS_WEDNESDAY].sort(), 'Higuma is not offered');
  engine.asSouth().chooseTargets(engine.findCardInZone('south', 'character', MS_MONDAY));

  assert.deepEqual(legalCardIds(engine, 'effectSearchSelection'), [MR1], 'only the Baroque Works card can be taken');
  engine.asSouth().chooseSearch(MR1);

  const south = engine.getView('south').players.south;
  assert.deepEqual(south.hand.map((c) => c.cardId), [MR1]);
  assert.deepEqual(south.trash.map((c) => c.cardId).sort(), [HIGUMA, HIGUMA, MS_MONDAY].sort(), 'the other two looked-at cards are trashed');
  assert.equal(south.deckCount, 1);
  assert.deepEqual(south.characters.flatMap((c) => (c ? [c.cardId] : [])).sort(), [HIGUMA, MS_WEDNESDAY].sort());
});

// OP18-070 Tom, Character. What its printed text promises:
// - when played, its player may return 1 DON!! to the DON!! deck and trash a card
//   from hand to add up to two Stage cards from their trash to hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-070'; // cost 1
const BIRDCAGE = 'OP05-040'; // Stage
const ARK_NOAH = 'OP06-041'; // Stage
const DRUM_KINGDOM = 'OP08-020'; // Stage
const KRIEG = 'OP01-066'; // Character
const BELLAMY = 'OP01-076'; // Character

test('OP18-070 returns 1 DON!! and trashes a card to add up to 2 Stages from the trash to hand', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD, BELLAMY], activeDon: 1, restedDon: 1, donDeckCount: 0, trash: [BIRDCAGE, KRIEG, ARK_NOAH, DRUM_KINGDOM] },
    {},
  );
  const south = engine.asSouth();

  south.play(CARD);
  south.acceptOptional();
  if (engine.getView('south').decisions[0]?.steps[0]?.kind === 'payCost') south.choose('effectCostReturnDon', ['rested-don:0']);
  assert.equal(engine.getState().players.south.donDeckCount, 1, '1 DON!! went back to the DON!! deck');
  const step = south.pendingDecision('effectTargetSelection').steps[0];
  const offered = step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
  assert.deepEqual(new Set(offered), new Set([BIRDCAGE, ARK_NOAH, DRUM_KINGDOM]), 'Krieg is not a Stage');
  south.chooseTargets(BIRDCAGE, ARK_NOAH);

  const view = south.view().players.south;
  assert.deepEqual(view.hand.map((c) => c.cardId).sort(), [ARK_NOAH, BIRDCAGE].sort());
  assert.deepEqual(view.trash.map((c) => c.cardId).sort(), [BELLAMY, DRUM_KINGDOM, KRIEG].sort(), 'Bellamy was trashed to pay');
});

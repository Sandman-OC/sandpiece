// ST38-012 Mr.4(Babe), Character. What its printed text promises:
// - once per turn, as an Activate: Main, its player may put 2 Baroque Works
//   cards from their trash at the bottom of their deck to give it +2000 power
//   until the end of the opponent's next End Phase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const MR4 = 'ST38-012';
const WEDNESDAY = 'ST38-002'; // Baroque Works, no effect
const MR9 = 'ST38-014'; // Baroque Works, no effect
const ROBIN = 'ST01-008'; // Straw Hat Crew, no effect

test('ST38-012 puts 2 Baroque Works cards from the trash under the deck for +2000 through the opponent turn, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: MR4, playedOnTurn: 0 }], trash: [WEDNESDAY, ROBIN, MR9, WEDNESDAY], deck: 5 },
    {},
  );
  const mr4 = engine.findCardInZone('south', 'character', MR4);
  const robin = engine.findCardInZone('south', 'trash', ROBIN);
  const power = () => engine.getView('south').players.south.characters.find((c) => c?.instanceId === mr4)?.power;

  engine.activateMain(mr4, 'south');
  engine.acceptLeadingOptional('south');
  const payment = engine.pendingDecision('effectCostReturnTrashToDeck', 'south');
  const step = payment.steps[0];
  if (step?.kind !== 'payCost') assert.fail(`expected a cost payment, got ${step?.kind}`);
  const offered = step.candidates.map((c) => c.ref.id);
  assert.equal(offered.length, 3, 'the three Baroque Works cards are offered');
  assert.ok(!offered.includes(robin), 'the Straw Hat Crew Robin is not offered');
  const paid = offered.slice(0, 2);
  engine.exec({ type: 'resolvePrompt', seat: 'south', promptId: payment.id, selectedIds: paid });

  const south = engine.getState().players.south;
  assert.deepEqual(new Set(south.deck.slice(-2)), new Set(paid), 'the two go to the bottom of the deck');
  assert.equal(south.trash.length, 2);
  assert.equal(power(), 8000);

  const again = engine.expectFailure({ type: 'activateEffect', seat: 'south', sourceInstanceId: mr4, trigger: 'activateMain' });
  assert.equal(again.accepted, false, 'a second activation in the same turn is refused');

  engine.endTurn('south');
  assert.equal(power(), 8000, 'still +2000 through the opponent turn');
  engine.endTurn('north');
  assert.equal(power(), 6000, 'gone once the opponent turn has ended');
});

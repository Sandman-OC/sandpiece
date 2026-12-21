// ST38-010 Mr.2.Bon.Kurei(Bentham), Character. What its printed text promises:
// - when K.O.d, its player may play a Baroque Works Character of cost 5 or less from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const BON_KUREI = 'ST38-010';
const WEDNESDAY = 'ST38-002'; // Baroque Works, cost 5, no effect
const MR5 = 'ST38-013'; // Baroque Works, cost 6
const ROBIN = 'ST01-008'; // Straw Hat Crew, cost 3, no effect

test('ST38-010 plays a Baroque Works Character of cost 5 or less from hand when K.O.d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: BON_KUREI, playedOnTurn: 0, rested: true }], hand: [WEDNESDAY, MR5, ROBIN] },
    { activeDon: 2 },
  );
  const bonKurei = engine.findCardInZone('south', 'character', BON_KUREI);
  const wednesday = engine.findCardInZone('south', 'hand', WEDNESDAY);

  engine.endTurn('south');
  engine.asNorth().attack(engine.leader('north'), bonKurei);
  engine.asSouth().chooseCounter();
  assert.ok(engine.getState().players.south.trash.includes(bonKurei), 'Bon Kurei is K.O.d');

  const pick = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a play pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [wednesday], 'not the cost 6 Mr.5, not the Straw Hat Crew Robin');
  engine.asSouth().choosePlay(wednesday);

  assert.ok(engine.getState().players.south.characterArea.includes(wednesday));
});

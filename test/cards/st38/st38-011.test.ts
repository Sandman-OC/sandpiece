// ST38-011 Mr.3(Galdino), Character. What its printed text promises:
// - when played, its player draws 1 and trashes 1 from hand;
// - when K.O.d, they may K.O. one opposing Character of cost 2 or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const MR3 = 'ST38-011';
const HEAT = 'ST02-011'; // cost 2, no effect
const ROBIN = 'ST01-008'; // cost 3, no effect

test('ST38-011 draws 1 and trashes 1 when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [MR3, ROBIN], deck: [HEAT, HEAT], activeDon: 3 }, {});
  const robin = engine.findCardInZone('south', 'hand', ROBIN);

  engine.playCard(MR3, 'south');
  assert.equal(engine.getState().players.south.hand.length, 2, 'draws 1');
  engine.resolveDecision('effectTrashFromHandSelection', { selectedIds: [robin] }, 'south');

  const south = engine.getState().players.south;
  assert.deepEqual(south.trash, [robin]);
  assert.equal(south.hand.length, 1);
  assert.equal(south.deck.length, 1);
});

test('ST38-011 K.O.s an opposing Character of cost 2 or less when K.O.d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: MR3, playedOnTurn: 0, rested: true }] },
    { character: [HEAT, ROBIN], activeDon: 2 },
  );
  const mr3 = engine.findCardInZone('south', 'character', MR3);
  const heat = engine.findCardInZone('north', 'character', HEAT);
  const robin = engine.findCardInZone('north', 'character', ROBIN);

  engine.endTurn('south');
  engine.asNorth().attack(engine.leader('north'), mr3);
  assert.ok(engine.getState().players.south.trash.includes(mr3), 'Mr.3 is K.O.d');

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [heat], 'the cost 3 Robin is not offered');
  engine.asSouth().chooseTargets(heat);

  const north = engine.getState().players.north;
  assert.ok(north.trash.includes(heat));
  assert.ok(north.characterArea.includes(robin));
});

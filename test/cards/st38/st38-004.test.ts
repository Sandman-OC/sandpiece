// ST38-004 Miss.Goldenweek(Marianne), Character. What its printed text promises:
// - when played and when K.O.d, its player may return one Character of cost 2
//   or less, on either side, to its owner's hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const GOLDENWEEK = 'ST38-004';
const KAROO = 'ST01-003'; // cost 1, no effect
const HEAT = 'ST02-011'; // cost 2, no effect
const ROBIN = 'ST01-008'; // cost 3, no effect

test('ST38-004 returns a Character of cost 2 or less from either side to its owner hand when played', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [GOLDENWEEK], character: [KAROO], activeDon: 4 },
    { character: [HEAT, ROBIN] },
  );
  const karoo = engine.findCardInZone('south', 'character', KAROO);
  const heat = engine.findCardInZone('north', 'character', HEAT);

  engine.playCard(GOLDENWEEK, 'south');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(new Set(pick.candidates.map((c) => c.ref.id)), new Set([karoo, heat]), 'the cost 3 Robin is not offered');
  engine.asSouth().chooseTargets(heat);

  assert.ok(engine.getState().players.north.hand.includes(heat), 'Heat is back in its owner hand');
  assert.ok(engine.getState().players.south.characterArea.includes(karoo));
});

test('ST38-004 returns a Character of cost 2 or less when K.O.d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: GOLDENWEEK, playedOnTurn: 0, rested: true }] },
    { character: [HEAT], activeDon: 2 },
  );
  const goldenweek = engine.findCardInZone('south', 'character', GOLDENWEEK);
  const heat = engine.findCardInZone('north', 'character', HEAT);

  engine.endTurn('south');
  engine.asNorth().attack(engine.leader('north'), goldenweek);
  assert.ok(engine.getState().players.south.trash.includes(goldenweek), 'Goldenweek is K.O.d');
  engine.asSouth().chooseTargets(heat);

  assert.ok(engine.getState().players.north.hand.includes(heat));
});

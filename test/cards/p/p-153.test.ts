// P-153 Portgas.D.Ace, Character. What its printed text promises:
// - when played, up to 2 opposing Characters get -3000 power until the end of the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const ACE = 'P-153';
const BEPO = 'ST02-012'; // 3000 power, no effect
const NAMI = 'OP01-016'; // 2000 power; its only effect is On Play
const FRANKY = 'ST01-010'; // 6000 power, no effect

function northPowers(engine: OnePieceTestEngine) {
  return engine.getView('south').players.north.characters.flatMap((c) => (c ? [[c.cardId, c.power]] : []));
}

test('P-153 gives at most 2 opposing Characters -3000 until the end of the turn', () => {
  const engine = OnePieceTestEngine.create({ hand: [ACE], activeDon: 6 }, { character: [BEPO, NAMI, FRANKY] });
  const bepo = engine.findCardInZone('north', 'character', BEPO);
  const franky = engine.findCardInZone('north', 'character', FRANKY);

  engine.playCard(ACE, 'south');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.equal(pick.candidates.length, 3, 'any opposing Character can be chosen');
  assert.equal(pick.max, 2, 'but no more than 2 of them');
  engine.asSouth().chooseTargets(bepo, franky);

  assert.deepEqual(northPowers(engine), [
    [BEPO, 0],
    [NAMI, 2000],
    [FRANKY, 3000],
  ]);

  engine.endTurn('south');
  assert.deepEqual(northPowers(engine), [
    [BEPO, 3000],
    [NAMI, 2000],
    [FRANKY, 6000],
  ], 'the reduction ends with the turn');
});

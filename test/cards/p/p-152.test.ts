// P-152 Edward.Newgate, Character. What its printed text promises:
// - when played, its player's Leader and every one of their Characters,
//   itself included, get +2000 power until the end of the turn;
// - then they may K.O. one opposing Character with 3000 power or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const NEWGATE = 'P-152';
const BEPO = 'ST02-012'; // 3000 power, no effect
const NAMI = 'OP01-016'; // 2000 power; its only effect is On Play
const FRANKY = 'ST01-010'; // 6000 power, no effect

function playNewgate() {
  const engine = OnePieceTestEngine.create(
    { hand: [NEWGATE], character: [{ cardId: BEPO, playedOnTurn: 0 }], activeDon: 10 },
    { character: [BEPO, NAMI, FRANKY] },
  );
  engine.playCard(NEWGATE, 'south');
  return engine;
}

function southPowers(engine: OnePieceTestEngine) {
  const south = engine.getView('south').players.south;
  return { leader: south.leader?.power, characters: south.characters.flatMap((c) => (c ? [[c.cardId, c.power]] : [])) };
}

test('P-152 gives its Leader and all its Characters +2000 for the turn', () => {
  const engine = playNewgate();

  assert.deepEqual(southPowers(engine), {
    leader: 7000,
    characters: [
      [BEPO, 5000],
      [NEWGATE, 14000],
    ],
  });

  engine.resolveDecision('effectTargetSelection', { selectedIds: [] }, 'south');
  engine.endTurn('south');
  assert.deepEqual(southPowers(engine), {
    leader: 5000,
    characters: [
      [BEPO, 3000],
      [NEWGATE, 12000],
    ],
  }, 'the boost ends with the turn');
});

test('P-152 then K.O.s an opposing Character of 3000 power or less, never a stronger one', () => {
  const engine = playNewgate();
  const bepo = engine.findCardInZone('north', 'character', BEPO);
  const nami = engine.findCardInZone('north', 'character', NAMI);
  const franky = engine.findCardInZone('north', 'character', FRANKY);

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id).sort(), [bepo, nami].sort(), 'the 6000-power Franky is not offered');
  assert.equal(pick.max, 1);
  engine.asSouth().chooseTargets(bepo);

  const north = engine.getState().players.north;
  assert.deepEqual(north.trash, [bepo]);
  assert.ok(north.characterArea.includes(nami));
  assert.ok(north.characterArea.includes(franky));
});

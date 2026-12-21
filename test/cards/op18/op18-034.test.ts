// OP18-034 Franky. What its printed text promises: when it is played, up to 1
// The Franky Family or Straw Hat Crew type card with a cost of 5 or less is
// played from hand; then, if its player has a Stage with a cost of 5 or more,
// up to 1 opposing Character with a cost of 6 or less is rested.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const FRANKY = 'OP18-034';
const USOPP = 'OP02-028'; // Straw Hat Crew, cost 3
const KIWI_MOZU = 'OP03-061'; // The Franky Family, cost 2
const MOMOO = 'OP03-035'; // East Blue, cost 2
const JINBE = 'OP09-067'; // Straw Hat Crew, cost 7
const KURO = 'OP04-023'; // cost 6
const SANJI_8 = 'OP16-086'; // cost 8
const BIRDCAGE = 'OP05-040'; // Stage, cost 5
const GALLEY_LA = 'OP03-075'; // Stage, cost 3

function playFranky(stage: string) {
  const engine = OnePieceTestEngine.create(
    { hand: [FRANKY, USOPP, KIWI_MOZU, MOMOO, JINBE], stage, activeDon: 6 },
    { character: [KURO, SANJI_8] },
  );
  engine.play(FRANKY, 'south');
  const pick = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a card pick, got ${pick?.kind}`);
  const offered = pick.candidates.map((c) => c.ref.id).filter((id) => id !== 'skip').sort();
  const usopp = engine.findCardInZone('south', 'hand', USOPP);
  assert.deepEqual(
    offered,
    [usopp, engine.findCardInZone('south', 'hand', KIWI_MOZU)].sort(),
    'the East Blue card and the cost 7 card are not offered',
  );
  engine.resolveDecision('effectPlaySelection', { selectedIds: [usopp] }, 'south');
  assert.ok(engine.getView('south').players.south.characters.some((c) => c?.cardId === USOPP), 'Usopp is in play');
  return engine;
}

test('OP18-034 plays a Straw Hat Crew card, then with a cost 5 Stage rests an opposing cost 6 or less Character', () => {
  const engine = playFranky(BIRDCAGE);
  const kuro = engine.findCardInZone('north', 'character', KURO);
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(
    pick.candidates.map((c) => c.ref.id).filter((id) => id !== 'skip'),
    [kuro],
    'the cost 8 Sanji is not offered',
  );
  engine.resolveDecision('effectTargetSelection', { selectedIds: [kuro] }, 'south');
  assert.equal(engine.getView('north').players.north.characters.find((c) => c?.instanceId === kuro)?.rested, true);
});

test('OP18-034 with only a cost 3 Stage rests nothing', () => {
  const engine = playFranky(GALLEY_LA);
  assert.equal(engine.hasPendingChoice('south'), false, 'no rest target is asked for');
  assert.ok(engine.getView('north').players.north.characters.every((c) => !c || !c.rested));
});

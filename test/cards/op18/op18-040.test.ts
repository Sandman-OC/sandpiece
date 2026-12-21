// OP18-040, an Event. What its printed text promises:
// - Main: K.O. up to 1 opposing rested Character with a cost of 7 or less;
// - Trigger: rest up to 1 opposing Character with a cost of 7 or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const SHOT = 'OP18-040';
const JINBE = 'OP09-067'; // cost 7
const SANJI_8 = 'OP16-086'; // cost 8
const KURO = 'OP04-023'; // cost 6

test('OP18-040 K.O.s an opposing rested Character with a cost of 7 or less', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [SHOT], activeDon: 4 },
    { character: [{ cardId: JINBE, rested: true }, { cardId: SANJI_8, rested: true }, KURO] },
  );
  const jinbe = engine.findCardInZone('north', 'character', JINBE);
  engine.play(SHOT, 'south');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(
    pick.candidates.map((c) => c.ref.id).filter((id) => id !== 'skip'),
    [jinbe],
    'the cost 8 and the active Characters are not offered',
  );
  engine.resolveDecision('effectTargetSelection', { selectedIds: [jinbe] }, 'south');
  assert.ok(engine.getView('north').players.north.trash.some((c) => c.instanceId === jinbe));
});

test('OP18-040 Trigger rests an opposing Character with a cost of 7 or less', () => {
  const engine = OnePieceTestEngine.create({ life: [SHOT] }, { character: [JINBE, SANJI_8] }, { activeSeat: 'north' });
  const jinbe = engine.findCardInZone('north', 'character', JINBE);
  engine.declareAttack(engine.leader('north'), engine.leader('south'), 'north');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'south');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(
    pick.candidates.map((c) => c.ref.id).filter((id) => id !== 'skip'),
    [jinbe],
    'the cost 8 Character is not offered',
  );
  engine.resolveDecision('effectTargetSelection', { selectedIds: [jinbe] }, 'south');
  assert.equal(engine.getView('north').players.north.characters.find((c) => c?.instanceId === jinbe)?.rested, true);
});

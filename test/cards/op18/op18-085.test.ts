// OP18-085 Cerberus, Character. What its printed text promises:
// - as an Activate: Main, its player may return it to its owner's hand so that one of
//   their Saint Shamrock Characters gains their pick of Rush, Banish or Unblockable
//   for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CERBERUS = 'OP18-085';
const SHAMROCK = 'OP18-119';
const FRANKY = 'ST01-010'; // cost 4, no effect
const RUSH = '0'; // the choice's options in printed order: Rush, Banish, Unblockable
const BANISH = '1';

function boardWithFreshShamrock() {
  return OnePieceTestEngine.create(
    {
      character: [
        { cardId: CERBERUS, playedOnTurn: 0 },
        { cardId: SHAMROCK, playedOnTurn: 3 },
        { cardId: FRANKY, playedOnTurn: 3 },
      ],
    },
    { life: ['ST01-003', 'ST01-009'] },
  );
}

test('OP18-085 returns to hand to give only a Saint Shamrock Rush this turn', () => {
  const engine = boardWithFreshShamrock();
  const shamrock = engine.findCardInZone('south', 'character', SHAMROCK);
  const barred = engine.expectFailure({
    type: 'declareAttack',
    seat: 'south',
    attackerId: shamrock,
    targetId: engine.leader('north'),
  });
  assert.equal(barred.accepted, false, 'a Character played this turn cannot attack yet');

  engine.activateMain(CERBERUS, 'south');
  engine.resolveDecision('effectOptional', { optionId: 'yes' }, 'south');
  assert.deepEqual(engine.getView('south').players.south.hand.map((c) => c.cardId), [CERBERUS], 'Cerberus went back to hand');

  engine.resolveDecision('effectActionChoice', { optionId: RUSH }, 'south');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [shamrock], 'Franky is not offered');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [shamrock] }, 'south');

  engine.attack(shamrock, engine.leader('north'), 'south');
  assert.equal(engine.getView('south').players.north.lifeCount, 1, 'Shamrock attacked the turn it was played');
  assert.equal(engine.getState().capabilityHistory.length, 0);
});

test('OP18-085 can give Banish instead, so the Life card goes to the trash', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: CERBERUS, playedOnTurn: 0 }, { cardId: SHAMROCK, playedOnTurn: 0 }] },
    { life: ['ST01-003', 'ST01-009'] },
  );
  const shamrock = engine.findCardInZone('south', 'character', SHAMROCK);
  engine.activateMain(CERBERUS, 'south');
  engine.resolveDecision('effectOptional', { optionId: 'yes' }, 'south');
  engine.resolveDecision('effectActionChoice', { optionId: BANISH }, 'south');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [shamrock] }, 'south');

  engine.attack(shamrock, engine.leader('north'), 'south');
  const north = engine.getView('north').players.north;
  assert.equal(north.lifeCount, 1);
  assert.equal(north.hand.length, 0, 'the Life card did not go to hand');
  assert.ok(north.trash.some((c) => c.cardId === 'ST01-003'), 'the Life card was trashed');
});

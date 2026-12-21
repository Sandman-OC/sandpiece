// OP18-014 Portgas.D.Ace. What its printed text promises: when it attacks, up
// to 1 of its player's Alabasta type Characters gains Rush for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const ACE = 'OP18-014';
const SANJI = 'OP04-007'; // Alabasta, no effect
const MOMOO = 'OP03-035'; // not Alabasta, no effect

test('OP18-014 gives Rush to an Alabasta Character played this turn when it attacks', () => {
  const engine = OnePieceTestEngine.create(
    { character: [ACE, { cardId: SANJI, playedOnTurn: 1 }, { cardId: MOMOO, playedOnTurn: 1 }] },
    {},
  );
  const ace = engine.findCardInZone('south', 'character', ACE);
  const sanji = engine.findCardInZone('south', 'character', SANJI);
  const momoo = engine.findCardInZone('south', 'character', MOMOO);
  const target = engine.leader('north');

  const early = engine.expectFailure({ type: 'declareAttack', seat: 'south', attackerId: sanji, targetId: target });
  assert.equal(early.accepted, false, 'Sanji cannot attack before Ace does');

  engine.declareAttack(ace, target, 'south');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  const offered = pick.candidates.map((c) => c.ref.id);
  assert.ok(offered.includes(sanji));
  assert.ok(!offered.includes(momoo), 'Momoo is not Alabasta');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [sanji] }, 'south');
  assert.equal(engine.getState().battle, null, 'the attack finished');

  assert.doesNotThrow(() => engine.declareAttack(sanji, target, 'south'), 'Sanji now attacks the turn it was played');
  const momooRefused = engine.expectFailure({ type: 'declareAttack', seat: 'south', attackerId: momoo, targetId: target });
  assert.equal(momooRefused.accepted, false, 'Momoo still cannot attack');
});

// OP18-033 Banban. What its printed text promises:
// - Blocker;
// - at the end of its player's turn, they may trash it to set up to 1 of their
//   Characters active.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const BANBAN = 'OP18-033';
const MOMOO = 'OP03-035';

test('OP18-033 may be trashed at the end of its player turn to set a Character active, not the Leader', () => {
  const engine = OnePieceTestEngine.create({ character: [BANBAN, { cardId: MOMOO, rested: true }] }, { life: 5 });
  const momoo = engine.findCardInZone('south', 'character', MOMOO);
  engine.declareAttack(engine.leader('south'), engine.leader('north'), 'south');

  engine.endTurn('south');
  engine.accept('south');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  const offered = pick.candidates.map((c) => c.ref.id);
  assert.ok(offered.includes(momoo));
  assert.ok(!offered.includes(engine.leader('south')), 'the Leader is not offered');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [momoo] }, 'south');

  const south = engine.getView('south').players.south;
  assert.ok(south.trash.some((c) => c.cardId === BANBAN), 'Banban was trashed');
  assert.equal(south.characters.find((c) => c?.instanceId === momoo)?.rested, false);
  assert.equal(south.leader.rested, true);
});

test('OP18-033 declined stays on the field', () => {
  const engine = OnePieceTestEngine.create({ character: [BANBAN, { cardId: MOMOO, rested: true }] }, {});
  engine.endTurn('south');
  engine.decline('south');
  const south = engine.getView('south').players.south;
  assert.ok(south.characters.some((c) => c?.cardId === BANBAN));
  assert.equal(south.characters.find((c) => c?.cardId === MOMOO)?.rested, true);
});

test('OP18-033 can block', () => {
  const engine = OnePieceTestEngine.create({ character: [BANBAN] }, {}, { activeSeat: 'north' });
  const banban = engine.findCardInZone('south', 'character', BANBAN);
  const lifeBefore = engine.getView('south').players.south.lifeCount;
  engine.declareAttack(engine.leader('north'), engine.leader('south'), 'north');
  engine.resolveDecision('battleBlocker', { selectedIds: [banban] }, 'south');
  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore, 'the attack went to Banban');
});

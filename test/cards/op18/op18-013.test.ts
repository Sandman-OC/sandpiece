// OP18-013 Pell. What its printed text promises:
// - while its player's Leader has the Alabasta type, it has Rush;
// - when it is played, its player may trash a Character card with 5000 power or
//   less from hand to draw 2 and trash up to 1 opposing Character with 3000
//   base power or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const PELL = 'OP18-013';
const ALABASTA_LEADER = 'OP04-001'; // Nefeltari Vivi, Alabasta
const OTHER_LEADER = 'OP13-001'; // Monkey.D.Luffy, not Alabasta
const SANJI = 'OP04-007'; // Character, 3000 power
const MOMOO = 'OP03-035'; // Character, 4000 power
const COBRA = 'OP13-011'; // Character, 6000 power
const BLUGORI = 'OP02-084'; // Character, 3000 base power
const MOUNTAIN_GOD = 'EB01-018'; // Character, 7000 base power

test('OP18-013 trashes a Character of 5000 power or less to draw 2 and trash a 3000 base power Character', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: ALABASTA_LEADER, hand: [PELL, SANJI, MOMOO, COBRA], deck: 10, activeDon: 5 },
    { character: [BLUGORI, { cardId: MOMOO }, MOUNTAIN_GOD] },
  );
  const sanji = engine.findCardInZone('south', 'hand', SANJI);
  const momoo = engine.findCardInZone('south', 'hand', MOMOO);
  const blugori = engine.findCardInZone('north', 'character', BLUGORI);

  engine.play(PELL, 'south');
  engine.acceptLeadingOptional('south');
  const payment = engine.getView('south').decisions[0];
  const step = payment?.steps[0];
  if (step?.kind !== 'payCost') assert.fail(`expected a cost payment, got ${step?.kind}`);
  assert.deepEqual(new Set(step.candidates.map((c) => c.ref.id)), new Set([sanji, momoo]), 'the 6000 power Cobra is not offered');
  engine.exec({ type: 'resolvePrompt', seat: 'south', promptId: payment!.id, selectedIds: [sanji] });
  assert.equal(engine.getView('south').players.south.hand.length, 4, 'three left, one trashed, two drawn');

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [blugori], 'the 4000 and 7000 power Characters are not offered');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [blugori] }, 'south');
  assert.ok(engine.getView('south').players.north.trash.some((c) => c.instanceId === blugori), 'Blugori was trashed');

  const lifeBefore = engine.getView('south').players.north.lifeCount;
  engine.declareAttack(engine.findCardInZone('south', 'character', PELL), engine.leader('north'), 'south');
  assert.equal(engine.getView('south').players.north.lifeCount, lifeBefore - 1, 'Rush: attacks the turn it is played');
});

test('OP18-013 has no Rush under a Leader without the Alabasta type', () => {
  const engine = OnePieceTestEngine.create({ leaderCardId: OTHER_LEADER, hand: [PELL], activeDon: 5 }, {});
  engine.play(PELL, 'south');
  const refused = engine.expectFailure({
    type: 'declareAttack',
    seat: 'south',
    attackerId: engine.findCardInZone('south', 'character', PELL),
    targetId: engine.leader('north'),
  });
  assert.equal(refused.accepted, false);
});

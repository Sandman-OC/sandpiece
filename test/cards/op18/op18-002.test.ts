// OP18-002 Igaram. What its printed text promises: when it is played, its
// player may trash an Alabasta type card from hand to draw 2.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const IGARAM = 'OP18-002';
const COBRA = 'OP13-011'; // Alabasta, no effect
const SANJI = 'OP04-007'; // Alabasta, no effect
const MOMOO = 'OP03-035'; // Animal and East Blue, no effect

test('OP18-002 may trash an Alabasta card from hand on play to draw 2; other cards are not offered', () => {
  const engine = OnePieceTestEngine.create({ hand: [IGARAM, COBRA, SANJI, MOMOO], deck: 10, activeDon: 1 }, {});
  const cobra = engine.findCardInZone('south', 'hand', COBRA);
  const sanji = engine.findCardInZone('south', 'hand', SANJI);
  const momoo = engine.findCardInZone('south', 'hand', MOMOO);

  engine.play(IGARAM, 'south');
  engine.acceptLeadingOptional('south');
  const payment = engine.getView('south').decisions[0];
  const step = payment?.steps[0];
  if (step?.kind !== 'payCost') assert.fail(`expected a cost payment, got ${step?.kind}`);
  const offered = step.candidates.map((c) => c.ref.id);
  assert.deepEqual(new Set(offered), new Set([cobra, sanji]), 'the Alabasta cards in hand are offered');
  assert.ok(!offered.includes(momoo), 'Momoo is not Alabasta');
  engine.exec({ type: 'resolvePrompt', seat: 'south', promptId: payment!.id, selectedIds: [cobra] });

  const south = engine.getView('south').players.south;
  assert.ok(south.trash.some((c) => c.instanceId === cobra), 'Cobra was trashed');
  assert.equal(south.hand.length, 4, 'Sanji and Momoo stay and 2 cards are drawn');
  assert.equal(south.deckCount, 8);
});

test('OP18-002 draws nothing when its player declines to trash', () => {
  const engine = OnePieceTestEngine.create({ hand: [IGARAM, COBRA], deck: 10, activeDon: 1 }, {});
  engine.play(IGARAM, 'south');
  engine.decline('south');
  const south = engine.getView('south').players.south;
  assert.equal(south.hand.length, 1);
  assert.equal(south.deckCount, 10);
});

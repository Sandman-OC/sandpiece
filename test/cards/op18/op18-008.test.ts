// OP18-008 Chaka. What its printed text promises:
// - while its player's Leader has the Alabasta type, it has Rush;
// - when it is played, its player may trash a Character card with 5000 power or
//   less from hand to draw 2, and it then has Banish for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CHAKA = 'OP18-008';
const ALABASTA_LEADER = 'OP04-001'; // Nefeltari Vivi, Alabasta
const OTHER_LEADER = 'OP13-001'; // Monkey.D.Luffy, not Alabasta
const SANJI = 'OP04-007'; // Character, 3000 power
const MOMOO = 'OP03-035'; // Character, 4000 power
const COBRA = 'OP13-011'; // Character, 6000 power
const EVENT = 'OP18-018'; // an Event card

test('OP18-008 trashes a Character of 5000 power or less to draw 2, then attacks with Rush and Banish', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: ALABASTA_LEADER, hand: [CHAKA, SANJI, MOMOO, COBRA, EVENT], deck: 10, activeDon: 5 },
    { life: 4 },
  );
  const sanji = engine.findCardInZone('south', 'hand', SANJI);
  const momoo = engine.findCardInZone('south', 'hand', MOMOO);

  engine.play(CHAKA, 'south');
  engine.acceptLeadingOptional('south');
  const payment = engine.getView('south').decisions[0];
  const step = payment?.steps[0];
  if (step?.kind !== 'payCost') assert.fail(`expected a cost payment, got ${step?.kind}`);
  assert.deepEqual(
    new Set(step.candidates.map((c) => c.ref.id)),
    new Set([sanji, momoo]),
    'the 6000 power Character and the Event are not offered',
  );
  engine.exec({ type: 'resolvePrompt', seat: 'south', promptId: payment!.id, selectedIds: [sanji] });
  assert.equal(engine.getView('south').players.south.hand.length, 5, 'four left, one trashed, two drawn');

  const north = () => engine.getView('north').players.north;
  const before = { hand: north().hand.length, trash: north().trash.length, life: north().lifeCount };
  engine.declareAttack(engine.findCardInZone('south', 'character', CHAKA), engine.leader('north'), 'south');
  assert.equal(north().lifeCount, before.life - 1, 'attacks the turn it is played');
  assert.equal(north().hand.length, before.hand, 'Banish: the Life card does not go to hand');
  assert.equal(north().trash.length, before.trash + 1);
});

test('OP18-008 has no Rush under a Leader without the Alabasta type, and no Banish without paying', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: OTHER_LEADER, hand: [CHAKA, SANJI], deck: 10, activeDon: 5 },
    { life: 4 },
  );
  engine.play(CHAKA, 'south');
  engine.decline('south');
  const chaka = engine.findCardInZone('south', 'character', CHAKA);
  const refused = engine.expectFailure({ type: 'declareAttack', seat: 'south', attackerId: chaka, targetId: engine.leader('north') });
  assert.equal(refused.accepted, false, 'no Rush');
  assert.equal(engine.getView('south').players.south.hand.length, 1, 'nothing drawn');
});

test('OP18-008 played without paying under an Alabasta Leader attacks without Banish', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: ALABASTA_LEADER, hand: [CHAKA, SANJI], deck: 10, activeDon: 5 },
    { life: 4 },
  );
  engine.play(CHAKA, 'south');
  engine.decline('south');
  const north = () => engine.getView('north').players.north;
  const handBefore = north().hand.length;
  engine.declareAttack(engine.findCardInZone('south', 'character', CHAKA), engine.leader('north'), 'south');
  assert.equal(north().hand.length, handBefore + 1, 'the Life card goes to hand');
});

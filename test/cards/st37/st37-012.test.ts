// ST37-012 Chaka & Pell, Character. What its printed text promises:
// - Rush;
// - once per turn, when the opponent attacks, its player may trash a card from
//   hand; then, if their Leader has the Alabasta type, the attack turns onto Chaka & Pell.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CHAKA_PELL = 'ST37-012';
const ALABASTA_LEADER = 'ST37-001';
const OTHER_LEADER = 'OP13-001'; // not Alabasta
const FRANKY = 'ST01-010'; // 6000 power, no effect

function payHandCost(engine: OnePieceTestEngine) {
  engine.acceptLeadingOptional('south');
  const payment = engine.pendingDecision('effectCostTrashFromHand', 'south');
  const step = payment.steps[0];
  if (step?.kind !== 'payCost') assert.fail(`expected a cost payment, got ${step?.kind}`);
  engine.exec({ type: 'resolvePrompt', seat: 'south', promptId: payment.id, selectedIds: [step.candidates[0]!.ref.id] });
}

test('ST37-012 can attack the turn it is played', () => {
  const engine = OnePieceTestEngine.create({ hand: [CHAKA_PELL], activeDon: 5 }, {});
  const lifeBefore = engine.getView('south').players.north.lifeCount;

  engine.playCard(CHAKA_PELL, 'south');
  engine.asSouth().attack(CHAKA_PELL, engine.leader('north'));

  assert.equal(engine.getView('south').players.north.lifeCount, lifeBefore - 1);
});

test('ST37-012 trashes a card to take an attack meant for its Leader, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: ALABASTA_LEADER, character: [{ cardId: CHAKA_PELL, playedOnTurn: 0 }], hand: 2 },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }], activeDon: 2 },
  );
  const chakaPell = engine.findCardInZone('south', 'character', CHAKA_PELL);
  const lifeBefore = engine.getView('south').players.south.lifeCount;

  engine.endTurn('south');
  engine.asNorth().attack(engine.leader('north'), engine.leader('south'));
  payHandCost(engine);

  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, lifeBefore, 'the Leader takes no damage');
  assert.equal(south.trash.length, 1, 'one card trashed from hand');
  assert.ok(south.characters.some((c) => c?.instanceId === chakaPell), '6000 power holds against the 5000-power Leader');

  engine.asNorth().attack(FRANKY, engine.leader('south'));
  assert.equal(engine.hasPendingChoice('south'), false, 'a second attack in the same turn is not offered the redirect');
  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore - 1, 'the second attack hits the Leader');
});

test('ST37-012 leaves the attack on the Leader under a Leader without the Alabasta type', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: OTHER_LEADER, character: [{ cardId: CHAKA_PELL, playedOnTurn: 0 }], hand: 2 },
    { activeDon: 2 },
  );

  engine.endTurn('south');
  engine.asNorth().attack(engine.leader('north'), engine.leader('south'));
  const lifeBefore = engine.getView('south').players.south.lifeCount;
  payHandCost(engine);

  const south = engine.getView('south').players.south;
  assert.equal(south.trash.length, 1, 'the hand cost is still paid');
  assert.equal(south.lifeCount, lifeBefore - 1, 'the Leader takes the hit');
});

// ST37-007 Monkey.D.Luffy, Character. What its printed text promises:
// - Rush;
// - once per turn, as an Activate: Main, its player may trash a card from hand
//   to negate the effects of one opposing Character of 10000 power or less for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const LUFFY = 'ST37-007';
const BLENHEIM = 'OP02-012'; // 3000 power, Blocker and nothing else
const BIG_LUFFY = 'P-041'; // 12000 power, no effect

test('ST37-007 can attack the turn it is played', () => {
  const engine = OnePieceTestEngine.create({ hand: [LUFFY], activeDon: 7 }, {});
  const lifeBefore = engine.getView('south').players.north.lifeCount;

  engine.playCard(LUFFY, 'south');
  engine.asSouth().attack(LUFFY, engine.leader('north'));

  assert.equal(engine.getView('south').players.north.lifeCount, lifeBefore - 1);
});

test('ST37-007 trashes a card to negate an opposing Character of 10000 power or less, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: LUFFY, playedOnTurn: 0 }], hand: 2 },
    { character: [BLENHEIM, BIG_LUFFY] },
  );
  const luffy = engine.findCardInZone('south', 'character', LUFFY);
  const blenheim = engine.findCardInZone('north', 'character', BLENHEIM);

  engine.activateMain(luffy, 'south');
  engine.acceptLeadingOptional('south');
  const payment = engine.getView('south').decisions[0]!;
  const step = payment.steps[0];
  if (step?.kind !== 'payCost') assert.fail(`expected a cost payment, got ${step?.kind}`);
  engine.exec({ type: 'resolvePrompt', seat: 'south', promptId: payment.id, selectedIds: [step.candidates[0]!.ref.id] });
  assert.equal(engine.getView('south').players.south.trash.length, 1, 'one card trashed from hand');

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [blenheim], 'the 12000-power Character is not offered');
  engine.asSouth().chooseTargets(blenheim);

  // Negated, Blenheim has no Blocker: an attack on the north Leader goes through.
  const lifeBefore = engine.getView('south').players.north.lifeCount;
  engine.asSouth().attack(luffy, engine.leader('north'));
  assert.equal(engine.hasPendingChoice('north'), false, 'north is not offered a block');
  assert.equal(engine.getView('south').players.north.lifeCount, lifeBefore - 1);

  const again = engine.expectFailure({
    type: 'activateEffect',
    seat: 'south',
    sourceInstanceId: luffy,
    trigger: 'activateMain',
  });
  assert.equal(again.accepted, false, 'a second activation in the same turn is refused');
});

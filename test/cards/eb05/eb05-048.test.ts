// EB05-048 Hedgehog Stinger, Event. What its printed text promises:
// - Main: its player may rest 1 DON!! and K.O. 1 of their own Characters whose
//   type includes Baroque Works; then every opposing Character of cost 0 cannot
//   use Blocker for the turn;
// - Counter: their Leader gets +3000 power for the battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const STINGER = 'EB05-048';
const ICE_AGE = 'OP02-117'; // Event: up to 1 opposing Character gets -5 cost this turn
const ULTI = 'EB05-032'; // 6000 power, no effect
const MS_WEDNESDAY = 'ST38-002'; // Baroque Works
const MR1 = 'OP01-083'; // Baroque Works
const HIGUMA = 'OP13-013'; // not Baroque Works
const BLENHEIM = 'OP02-012'; // Blocker, cost 2
const NEKOMAMUSHI = 'OP02-038'; // Blocker, cost 3

test('EB05-048 Main K.O.s a Baroque Works Character so cost 0 Characters cannot block this turn', () => {
  const engine = OnePieceTestEngine.create(
    {
      hand: [ICE_AGE, STINGER],
      character: [{ cardId: ULTI, playedOnTurn: 0 }, MS_WEDNESDAY, MR1, HIGUMA],
      activeDon: 3,
    },
    { character: [BLENHEIM, NEKOMAMUSHI] },
  );
  engine.asSouth().play(ICE_AGE);
  engine.asSouth().chooseTargets(BLENHEIM);
  assert.equal(engine.getView('north').players.north.characters[0]?.cost, 0, 'Blenheim now costs 0');

  engine.asSouth().play(STINGER);
  engine.asSouth().acceptOptional();
  assert.equal(engine.getView('south').players.south.restedDon, 3, 'one DON!! rested for the cost, two for the Events');
  const payment = engine.pendingDecision('effectCostKoCharacter', 'south');
  const step = payment.steps[0];
  if (step?.kind !== 'payCost') assert.fail(`expected a cost payment, got ${step?.kind}`);
  const offered = step.candidates.map((c) => engine.getState().cards[c.ref.id]!.cardId);
  assert.deepEqual(offered.sort(), [MR1, MS_WEDNESDAY].sort(), 'Ulti and Higuma are not Baroque Works');
  engine.exec({
    type: 'resolvePrompt',
    seat: 'south',
    promptId: payment.id,
    selectedIds: [engine.findCardInZone('south', 'character', MS_WEDNESDAY)],
  });
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === MS_WEDNESDAY));

  engine.asSouth().attack(ULTI, engine.leader('north'));
  const block = engine.pendingDecision('battleBlocker', 'north').steps[0];
  if (block?.kind !== 'selectEntity') assert.fail(`expected a block choice, got ${block?.kind}`);
  const blockers = block.candidates.flatMap((c) => {
    const card = engine.getState().cards[c.ref.id];
    return card ? [card.cardId] : [];
  });
  assert.deepEqual(blockers, [NEKOMAMUSHI], 'the cost 0 Blenheim cannot block, the cost 3 Nekomamushi still can');
});

test('EB05-048 Counter gives the Leader +3000, enough to stop a 6000 attack', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [STINGER], activeDon: 1 },
    { character: [{ cardId: ULTI, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(ULTI, engine.leader('south'));
  engine.asSouth().chooseCounter(STINGER);

  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, 4, '8000 beats 6000, no Life lost');
  assert.equal(south.leader.power, 5000, 'the boost lasts only for the battle');
});

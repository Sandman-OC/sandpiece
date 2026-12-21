// OP18-114 Wanze, Character. What its printed text promises:
// - when played, its player looks at all their Life cards and puts them back in an
//   order they choose;
// - [Trigger] if its owner's Leader's type includes CP, they may put a Character of
//   cost 5 or less, either side's, on the bottom of its owner's deck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const WANZE = 'OP18-114';
const LUCCI_LEADER = 'OP07-079'; // CP0 Leader
const KAROO = 'ST01-003';
const VIVI = 'ST01-009';
const FRANKY = 'ST01-010'; // cost 4
const ZORO = 'ST14-013'; // cost 6

test('OP18-114 puts all its player\'s Life cards back in the order they choose', () => {
  const engine = OnePieceTestEngine.create({ hand: [WANZE], activeDon: 3, life: [KAROO, VIVI, FRANKY] }, {});
  engine.play(WANZE, 'south');

  const order = engine.pendingDecision('effectRearrangeLifeOrder', 'south').steps[0];
  assert.equal(order?.kind, 'orderItems');
  if (order?.kind !== 'orderItems') return;
  const cardOf = (id: string) => engine.getState().cards[id]!.cardId;
  assert.deepEqual(new Set(order.candidates.map((c) => cardOf(c.ref.id))), new Set([KAROO, VIVI, FRANKY]), 'every Life card is shown');
  const chosen = [FRANKY, KAROO, VIVI].map((cardId) => order.candidates.find((c) => cardOf(c.ref.id) === cardId)!.ref.id);
  engine.resolveDecision('effectRearrangeLifeOrder', { selectedIds: chosen }, 'south');

  const state = engine.getState();
  assert.deepEqual(state.players.south.life.map((id) => state.cards[id]!.cardId), [FRANKY, KAROO, VIVI]);
});

function triggerWanze(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }, { cardId: ZORO, playedOnTurn: 0 }] },
    { leaderCardId, life: [WANZE, KAROO] },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');
  return engine;
}

test('OP18-114 [Trigger] sends a Character of cost 5 or less to the bottom of its owner\'s deck', () => {
  const engine = triggerWanze(LUCCI_LEADER);
  const pick = engine.pendingDecision('effectTargetSelection', 'north').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const franky = engine.findCardInZone('south', 'character', FRANKY);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [franky], 'the cost 6 Zoro is not offered');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [franky] }, 'north');

  const state = engine.getState();
  assert.equal(state.cards[state.players.south.deck.at(-1)!]!.cardId, FRANKY);
});

test('OP18-114 [Trigger] does nothing for a Leader whose type has no CP', () => {
  const engine = triggerWanze('OP13-001');
  assert.equal(engine.hasPendingChoice('north'), false);
});

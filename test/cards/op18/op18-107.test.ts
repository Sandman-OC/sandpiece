// OP18-107 Nero, Character. What its printed text promises:
// - it has Blocker;
// - [Trigger] if its owner's Leader's type includes CP, they may put a Character of
//   cost 5 or less, either side's, on the bottom of its owner's deck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const NERO = 'OP18-107';
const LUCCI_LEADER = 'OP07-079'; // CP0 Leader
const KAROO = 'ST01-003';
const FRANKY = 'ST01-010'; // cost 4
const ZORO = 'ST14-013'; // cost 6

test('OP18-107 can block an attack', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: NERO, playedOnTurn: 0 }] },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.attack(FRANKY, engine.leader('south'), 'north');
  engine.resolveDecision('battleBlocker', { selectedIds: [engine.findCardInZone('south', 'character', NERO)] }, 'south');
  assert.equal(engine.getView('south').players.south.lifeCount, 4, 'the Leader took no damage');
});

function triggerNero(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }, { cardId: ZORO, playedOnTurn: 0 }] },
    { leaderCardId, life: [NERO, KAROO] },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');
  return engine;
}

test('OP18-107 [Trigger] sends a Character of cost 5 or less to the bottom of its owner\'s deck', () => {
  const engine = triggerNero(LUCCI_LEADER);
  const pick = engine.pendingDecision('effectTargetSelection', 'north').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const franky = engine.findCardInZone('south', 'character', FRANKY);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [franky], 'the cost 6 Zoro is not offered');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [franky] }, 'north');

  const state = engine.getState();
  assert.equal(state.cards[state.players.south.deck.at(-1)!]!.cardId, FRANKY);
});

test('OP18-107 [Trigger] does nothing for a Leader whose type has no CP', () => {
  const engine = triggerNero('OP13-001');
  assert.equal(engine.hasPendingChoice('north'), false);
  assert.equal(engine.getView('south').players.south.characters.filter(Boolean).length, 2);
});

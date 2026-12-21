// OP18-025 Gonbe. What its printed text promises: at the end of its player's
// turn, if it is rested, their Leader is set active.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const GONBE = 'OP18-025';

function endTurnAfterLeaderAttack(gonbeRested: boolean) {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: GONBE, rested: gonbeRested }] }, { life: 5 });
  engine.declareAttack(engine.leader('south'), engine.leader('north'), 'south');
  assert.equal(engine.getView('south').players.south.leader.rested, true);
  engine.endTurn('south');
  return engine.getView('south').players.south.leader.rested;
}

test('OP18-025 sets its Leader active at the end of the turn while it is rested', () => {
  assert.equal(endTurnAfterLeaderAttack(true), false);
});

test('OP18-025 does nothing while it is active', () => {
  assert.equal(endTurnAfterLeaderAttack(false), true);
});

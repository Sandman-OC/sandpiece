// OP18-030 Nami. What its printed text promises: during the opponent's turn,
// while it is rested, it has -2000 power.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const NAMI = 'OP18-030';

function namiPower(rested: boolean, activeSeat: 'south' | 'north') {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: NAMI, rested }] }, {}, { activeSeat });
  return engine.getView('south').players.south.characters.find((c) => c?.cardId === NAMI)?.power;
}

test('OP18-030 has 4000 power when rested on the opponent turn', () => {
  assert.equal(namiPower(true, 'north'), 4000);
});

test('OP18-030 keeps 6000 power when active, or rested on its own turn', () => {
  assert.equal(namiPower(false, 'north'), 6000, 'active on the opponent turn');
  assert.equal(namiPower(true, 'south'), 6000, 'rested on its own turn');
});

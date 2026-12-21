// OP18-112 Yamakaji, Character. What its printed text promises: it has Blocker, so it
// can rest to become the target of an attack.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const YAMAKAJI = 'OP18-112'; // 7000 power
const FRANKY = 'ST01-010'; // 6000 power

test('OP18-112 blocks an attack on its Leader and wins the battle', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: YAMAKAJI, playedOnTurn: 0 }] },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.attack(FRANKY, engine.leader('south'), 'north');
  engine.resolveDecision('battleBlocker', { selectedIds: [engine.findCardInZone('south', 'character', YAMAKAJI)] }, 'south');

  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, 4, 'the Leader took no damage');
  assert.equal(south.characters.find((c) => c?.cardId === YAMAKAJI)?.rested, true, 'Yamakaji rested to block');
});

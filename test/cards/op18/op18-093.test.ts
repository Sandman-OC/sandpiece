// OP18-093 Sleeptids, Character. What its printed text promises:
// - a deck may hold any number of copies of it;
// - it has Blocker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import { validateDeckForFormat } from '@tcg/op-cards';
import '../../../src/sets/index.ts';

const SLEEPTIDS = 'OP18-093';
const BROOK = 'OP18-090'; // black Character with no deck-building rule
const LUFFY_LEADER = 'OP17-079'; // black Leader
const FRANKY = 'ST01-010';

test('OP18-093 may fill a whole deck, while an ordinary card stops at 4 copies', () => {
  const allSleeptids = validateDeckForFormat('standard', [
    { cardId: LUFFY_LEADER, quantity: 1 },
    { cardId: SLEEPTIDS, quantity: 50 },
  ]);
  assert.equal(allSleeptids.valid, true);

  const fiveBrooks = validateDeckForFormat('standard', [
    { cardId: LUFFY_LEADER, quantity: 1 },
    { cardId: SLEEPTIDS, quantity: 45 },
    { cardId: BROOK, quantity: 5 },
  ]);
  assert.equal(fiveBrooks.valid, false);
});

test('OP18-093 can block an attack', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: SLEEPTIDS, playedOnTurn: 0 }] },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.attack(FRANKY, engine.leader('south'), 'north');
  const sleeptids = engine.findCardInZone('south', 'character', SLEEPTIDS);
  engine.resolveDecision('battleBlocker', { selectedIds: [sleeptids] }, 'south');

  assert.equal(engine.getView('south').players.south.lifeCount, 4, 'the Leader took no damage');
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === SLEEPTIDS), 'Sleeptids lost the battle');
});

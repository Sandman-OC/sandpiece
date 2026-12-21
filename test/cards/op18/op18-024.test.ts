// OP18-024 Kokoro. What its printed text promises:
// - Blocker;
// - at the end of its player's turn, they may trash it to set their Leader
//   active.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const KOKORO = 'OP18-024';

test('OP18-024 may be trashed at the end of its player turn to set their Leader active', () => {
  const engine = OnePieceTestEngine.create({ character: [KOKORO] }, { life: 5 });
  engine.declareAttack(engine.leader('south'), engine.leader('north'), 'south');
  assert.equal(engine.getView('south').players.south.leader.rested, true);

  engine.endTurn('south');
  engine.accept('south');
  const south = engine.getView('south').players.south;
  assert.ok(south.trash.some((c) => c.cardId === KOKORO), 'Kokoro was trashed');
  assert.equal(south.leader.rested, false, 'the Leader is active for the opponent turn');
});

test('OP18-024 declined stays on the field and leaves the Leader rested', () => {
  const engine = OnePieceTestEngine.create({ character: [KOKORO] }, { life: 5 });
  engine.declareAttack(engine.leader('south'), engine.leader('north'), 'south');
  engine.endTurn('south');
  engine.decline('south');
  const south = engine.getView('south').players.south;
  assert.ok(south.characters.some((c) => c?.cardId === KOKORO));
  assert.equal(south.leader.rested, true);
});

test('OP18-024 can block', () => {
  const engine = OnePieceTestEngine.create({ character: [KOKORO] }, {}, { activeSeat: 'north' });
  const kokoro = engine.findCardInZone('south', 'character', KOKORO);
  const lifeBefore = engine.getView('south').players.south.lifeCount;
  engine.declareAttack(engine.leader('north'), engine.leader('south'), 'north');
  engine.resolveDecision('battleBlocker', { selectedIds: [kokoro] }, 'south');
  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore, 'the attack went to Kokoro');
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === KOKORO), 'Kokoro was K.O.d instead');
});

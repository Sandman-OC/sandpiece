// OP18-036 Monkey.D.Luffy. What its printed text promises: at the end of its
// player's turn, they may trash it to draw 1 card and set their Leader active.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const LUFFY = 'OP18-036';

test('OP18-036 may be trashed at the end of its player turn to draw 1 and set their Leader active', () => {
  const engine = OnePieceTestEngine.create({ character: [LUFFY], hand: 2 }, { life: 5 });
  engine.declareAttack(engine.leader('south'), engine.leader('north'), 'south');
  const handBefore = engine.getView('south').players.south.hand.length;

  engine.endTurn('south');
  engine.accept('south');
  const south = engine.getView('south').players.south;
  assert.ok(south.trash.some((c) => c.cardId === LUFFY), 'Luffy was trashed');
  assert.equal(south.hand.length, handBefore + 1, 'one card drawn');
  assert.equal(south.leader.rested, false);
});

test('OP18-036 declined keeps it, draws nothing and leaves the Leader rested', () => {
  const engine = OnePieceTestEngine.create({ character: [LUFFY], hand: 2 }, { life: 5 });
  engine.declareAttack(engine.leader('south'), engine.leader('north'), 'south');
  const handBefore = engine.getView('south').players.south.hand.length;
  engine.endTurn('south');
  engine.decline('south');
  const south = engine.getView('south').players.south;
  assert.ok(south.characters.some((c) => c?.cardId === LUFFY));
  assert.equal(south.hand.length, handBefore);
  assert.equal(south.leader.rested, true);
});

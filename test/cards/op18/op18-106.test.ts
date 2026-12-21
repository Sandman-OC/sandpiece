// OP18-106 Doberman, Character. What its printed text promises: it has Double Attack,
// so a hit on the Leader takes 2 Life cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const DOBERMAN = 'OP18-106';
const FRANKY = 'ST01-010'; // 6000 power, no effect

test('OP18-106 takes 2 Life cards with one hit, where an ordinary attacker takes 1', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: DOBERMAN, playedOnTurn: 0 }, { cardId: FRANKY, playedOnTurn: 0 }] },
    {},
  );
  engine.attack(DOBERMAN, engine.leader('north'), 'south');
  assert.equal(engine.getView('south').players.north.lifeCount, 2);

  engine.attack(FRANKY, engine.leader('north'), 'south');
  assert.equal(engine.getView('south').players.north.lifeCount, 1);
});

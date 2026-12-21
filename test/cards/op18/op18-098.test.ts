// OP18-098 Onigumo, Character. What its printed text promises: it has Unblockable.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const ONIGUMO = 'OP18-098';
const FRANKY = 'ST01-010'; // no effect
const YAMAKAJI = 'OP18-112'; // Blocker

function blockerAsked(engine: OnePieceTestEngine): boolean {
  return engine
    .getState()
    .promptQueue.some((p) => p.kind === 'choice' && p.status === 'pending' && p.resolutionContext?.intent === 'battleBlocker');
}

test('OP18-098 cannot be blocked, while another attacker can', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: ONIGUMO, playedOnTurn: 0 }, { cardId: FRANKY, playedOnTurn: 0 }] },
    { character: [{ cardId: YAMAKAJI, playedOnTurn: 0 }] },
  );
  engine.attack(ONIGUMO, engine.leader('north'), 'south');
  assert.equal(blockerAsked(engine), false, 'no blocker step for Onigumo');
  assert.equal(engine.getView('south').players.north.lifeCount, 3, 'the attack hit the Leader');

  engine.attack(FRANKY, engine.leader('north'), 'south');
  assert.equal(blockerAsked(engine), true, 'Yamakaji may block an ordinary attacker');
});

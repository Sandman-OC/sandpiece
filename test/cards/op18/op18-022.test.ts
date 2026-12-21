// OP18-022 Monkey.D.Luffy, Leader. What its printed text promises: with 3 or
// more DON!! given, once per turn when it attacks, its player may set it
// active; if they do, it does not become active in their next Refresh Phase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const LUFFY = 'OP18-022';

function leaderRested(engine: OnePieceTestEngine) {
  return engine.getView('south').players.south.leader.rested;
}

test('OP18-022 with 3 DON!! sets itself active after attacking once per turn, then skips its next refresh', () => {
  const engine = OnePieceTestEngine.create({ leaderCardId: LUFFY, activeDon: 3 }, { life: 5 });
  const leader = engine.leader('south');
  engine.attachDon(leader, 3, 'south');

  engine.declareAttack(leader, engine.leader('north'), 'south');
  engine.accept('south');
  assert.equal(leaderRested(engine), false, 'set active after the attack');

  engine.declareAttack(leader, engine.leader('north'), 'south');
  assert.equal(engine.hasPendingChoice('south'), false, 'no second offer in the same turn');
  assert.equal(leaderRested(engine), true);

  engine.endTurn('south');
  engine.endTurn('north');
  assert.equal(engine.getView('south').activeSeat, 'south');
  assert.equal(leaderRested(engine), true, 'it stays rested through its next Refresh Phase');
});

test('OP18-022 with 2 DON!! offers nothing', () => {
  const engine = OnePieceTestEngine.create({ leaderCardId: LUFFY, activeDon: 2 }, { life: 5 });
  const leader = engine.leader('south');
  engine.attachDon(leader, 2, 'south');
  engine.declareAttack(leader, engine.leader('north'), 'south');
  assert.equal(engine.hasPendingChoice('south'), false);
  assert.equal(leaderRested(engine), true);
});

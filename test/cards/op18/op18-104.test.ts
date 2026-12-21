// OP18-104 Strawberry, Character. What its printed text promises: it has Banish, so a
// Life card it takes goes to the trash and its [Trigger] does not activate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const STRAWBERRY = 'OP18-104';
const FRANKY = 'ST01-010'; // 6000 power, no effect
const TRIGGER_EVENT = 'OP18-094'; // has a [Trigger] that draws
const KAROO = 'ST01-003';

function lifeTriggerOffered(engine: OnePieceTestEngine) {
  return engine
    .getState()
    .promptQueue.some((p) => p.kind === 'choice' && p.status === 'pending' && p.resolutionContext?.intent === 'lifeTrigger');
}

test('OP18-104 trashes the Life card it takes without offering its Trigger', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: STRAWBERRY, playedOnTurn: 0 }] },
    { life: [TRIGGER_EVENT, KAROO], deck: [KAROO] },
  );
  engine.attack(STRAWBERRY, engine.leader('north'), 'south');

  assert.equal(lifeTriggerOffered(engine), false);
  const north = engine.getView('north').players.north;
  assert.equal(north.lifeCount, 1);
  assert.equal(north.hand.length, 0, 'nothing went to hand and nothing was drawn');
  assert.deepEqual(north.trash.map((c) => c.cardId), [TRIGGER_EVENT]);
});

test('OP18-104 an attacker without Banish lets the Trigger be offered', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
    { life: [TRIGGER_EVENT, KAROO], deck: [KAROO] },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  assert.equal(lifeTriggerOffered(engine), true);
});

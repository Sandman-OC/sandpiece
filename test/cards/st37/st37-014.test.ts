// ST37-014 Eyelashes, Character. What its printed text promises:
// - it has Blocker while every Character its player has is of the Alabasta type.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const EYELASHES = 'ST37-014';
const KAROO = 'ST01-003'; // Alabasta type, no effect
const BEPO = 'ST02-012'; // not Alabasta, no effect

function attackSouthLeader(others: string[]) {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: EYELASHES, playedOnTurn: 0 }, ...others] },
    { activeDon: 2 },
  );
  engine.endTurn('south');
  engine.asNorth().attack(engine.leader('north'), engine.leader('south'));
  return engine;
}

test('ST37-014 can block while its player has only Alabasta Characters', () => {
  const engine = attackSouthLeader([KAROO]);

  const block = engine.pendingDecision('battleBlocker', 'south').steps[0];
  if (block?.kind !== 'selectEntity') assert.fail(`expected a blocker pick, got ${block?.kind}`);
  const eyelashes = engine.findCardInZone('south', 'character', EYELASHES);
  assert.deepEqual(block.candidates.map((c) => c.ref.id).filter((id) => id !== 'skip'), [eyelashes]);
  engine.asSouth().chooseBlocker(EYELASHES);
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.instanceId === eyelashes), 'Eyelashes took the hit');
});

test('ST37-014 cannot block once a Character without the Alabasta type is on its side', () => {
  const engine = attackSouthLeader([BEPO]);

  assert.equal(engine.hasPendingChoice('south'), false, 'no block is offered');
  const south = engine.getView('south').players.south;
  assert.ok(south.characters.some((c) => c?.cardId === EYELASHES));
  assert.equal(south.lifeCount, 3, 'the Leader takes the hit');
});

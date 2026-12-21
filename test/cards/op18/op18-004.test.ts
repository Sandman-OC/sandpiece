// OP18-004 Karoo, 4000 power. What its printed text promises: at 5000 power or
// more it has Rush, at 6000 or more Banish, at 7000 or more Unblockable.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const KAROO = 'OP18-004';
const BLENHEIM = 'OP02-012'; // Blocker, 3000 power

test('OP18-004 has Rush only once it reaches 5000 power', () => {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: KAROO, playedOnTurn: 1 }], activeDon: 1 }, {});
  const karoo = engine.findCardInZone('south', 'character', KAROO);
  const target = engine.leader('north');

  const refused = engine.expectFailure({ type: 'declareAttack', seat: 'south', attackerId: karoo, targetId: target });
  assert.equal(refused.accepted, false, 'at 4000 power it cannot attack the turn it is played');

  engine.attachDon(karoo, 1, 'south');
  const lifeBefore = engine.getView('south').players.north.lifeCount;
  engine.declareAttack(karoo, target, 'south');
  assert.equal(engine.getView('south').players.north.lifeCount, lifeBefore - 1, 'at 5000 power it attacks');
});

function attackLeader(attachedDon: number) {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: KAROO, attachedDon }] },
    { life: 4, character: [{ cardId: BLENHEIM }] },
  );
  const north = () => engine.getView('north').players.north;
  const before = { hand: north().hand.length, trash: north().trash.length, life: north().lifeCount };
  engine.declareAttack(engine.findCardInZone('south', 'character', KAROO), engine.leader('north'), 'south');
  const blockerOffered = engine.hasPendingChoice('north');
  if (blockerOffered) engine.resolveDecision('battleBlocker', { selectedIds: [] }, 'north');
  return { engine, before, after: { hand: north().hand.length, trash: north().trash.length, life: north().lifeCount }, blockerOffered };
}

test('OP18-004 has Banish at 6000 power: the Life card it takes is trashed', () => {
  const at5000 = attackLeader(1);
  assert.equal(at5000.after.life, at5000.before.life - 1);
  assert.equal(at5000.after.hand, at5000.before.hand + 1, 'at 5000 power the Life card goes to hand');

  const at6000 = attackLeader(2);
  assert.equal(at6000.after.life, at6000.before.life - 1);
  assert.equal(at6000.after.hand, at6000.before.hand, 'at 6000 power the Life card does not go to hand');
  assert.equal(at6000.after.trash, at6000.before.trash + 1, 'it goes to the trash');
});

test('OP18-004 is Unblockable at 7000 power, not below', () => {
  assert.equal(attackLeader(2).blockerOffered, true, 'at 6000 power the defender may block');
  const at7000 = attackLeader(3);
  assert.equal(at7000.blockerOffered, false, 'at 7000 power no block is offered');
  assert.equal(at7000.after.life, at7000.before.life - 1, 'the attack reaches the Leader');
});

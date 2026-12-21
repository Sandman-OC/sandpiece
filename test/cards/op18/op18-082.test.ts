// OP18-082 Catarina Devon, Character. What its printed text promises:
// - when it attacks, its base power becomes the opposing Leader's power for the turn;
// - [On K.O.] its player may trash a card from hand; then, if their Leader has the
//   Blackbeard Pirates type, it comes back from the trash rested.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const DEVON = 'OP18-082';
const TEACH = 'OP16-080'; // Blackbeard Pirates Leader
const LUFFY_LEADER = 'OP13-001'; // Straw Hat Crew Leader, 5000 power
const NEWGATE_LEADER = 'OP02-001'; // 6000 power Leader
const URASHIMA = 'OP01-092'; // cost 7, 9000 power, no effect
const KAROO = 'ST01-003';
const VIVI = 'ST01-009';

test('OP18-082 takes the opposing Leader power as its base power when it attacks', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: DEVON, playedOnTurn: 0 }] },
    { leaderCardId: NEWGATE_LEADER },
  );
  const devon = engine.findCardInZone('south', 'character', DEVON);
  const powerOf = () => engine.getView('south').players.south.characters.find((c) => c?.instanceId === devon)?.power;
  assert.equal(powerOf(), 3000, 'printed power before attacking');

  engine.attack(DEVON, engine.leader('north'), 'south');

  const leaderPower = engine.getView('south').players.north.leader.power;
  assert.equal(leaderPower, 6000);
  assert.equal(powerOf(), leaderPower, 'base power now matches the opposing Leader');
});

function koDevon(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, character: [{ cardId: DEVON, playedOnTurn: 0, rested: true }], hand: [KAROO, VIVI] },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.attack(URASHIMA, engine.findCardInZone('south', 'character', DEVON), 'north');
  engine.resolveDecision('battleCounter', { selectedIds: [] }, 'south');
  engine.resolveDecision('effectOptional', { optionId: 'yes' }, 'south');
  engine.resolveDecision('effectCostTrashFromHand', { selectedIds: [engine.findCardInZone('south', 'hand', KAROO)] }, 'south');
  return engine;
}

test('OP18-082 returns from the trash rested after paying a hand card, with a Blackbeard Pirates Leader', () => {
  const engine = koDevon(TEACH);
  const south = engine.getView('south').players.south;
  const devon = south.characters.find((c) => c?.cardId === DEVON);
  assert.ok(devon, 'Devon is back on the field');
  assert.equal(devon.rested, true, 'played rested');
  assert.deepEqual(south.hand.map((c) => c.cardId), [VIVI], 'one hand card paid');
  assert.ok(south.trash.some((c) => c.cardId === KAROO));
  assert.equal(engine.getState().capabilityHistory.length, 0);
});

test('OP18-082 stays in the trash when the Leader lacks the Blackbeard Pirates type', () => {
  const engine = koDevon(LUFFY_LEADER);
  const south = engine.getView('south').players.south;
  assert.ok(!south.characters.some((c) => c?.cardId === DEVON), 'Devon is not played');
  assert.ok(south.trash.some((c) => c.cardId === DEVON), 'Devon stays in the trash');
});

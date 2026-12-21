// OP18-039, an Event. What its printed text promises: as a Counter, up to 1 of
// its player's Monkey.D.Luffy cards gains +2000 power for the battle; then, if
// their Leader is active, they draw 1 card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const AXE = 'OP18-039';
const LUFFY_LEADER = 'OP13-001'; // Monkey.D.Luffy, 5000 power
const SAKAZUKI_LEADER = 'ST06-001';
const COBRA = 'OP13-011'; // 6000 power

function counterOnLeader(leaderCardId: string, leaderAttackedFirst: boolean) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, hand: [AXE], activeDon: 1, life: 5 },
    { character: [COBRA], life: 5 },
  );
  if (leaderAttackedFirst) engine.declareAttack(engine.leader('south'), engine.leader('north'), 'south');
  engine.endTurn('south');
  assert.equal(engine.getView('south').activeSeat, 'north');
  const handBefore = engine.getView('south').players.south.hand.length;
  const lifeBefore = engine.getView('south').players.south.lifeCount;
  engine.declareAttack(engine.findCardInZone('north', 'character', COBRA), engine.leader('south'), 'north');
  engine.resolveDecision(
    'battleCounter',
    { selectedIds: [engine.findCardInZone('south', 'hand', AXE)] },
    'south',
  );
  return { engine, handBefore, lifeBefore };
}

test('OP18-039 gives a Monkey.D.Luffy Leader +2000 for the battle and draws 1 while the Leader is active', () => {
  const { engine, handBefore, lifeBefore } = counterOnLeader(LUFFY_LEADER, false);
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  engine.resolveDecision('effectTargetSelection', { selectedIds: [engine.leader('south')] }, 'south');
  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, lifeBefore, 'at 7000 the Leader held off the 6000 attack');
  assert.equal(south.hand.length, handBefore, 'the Event left hand and one card was drawn');
});

test('OP18-039 draws nothing while the Leader is rested', () => {
  const { engine, handBefore, lifeBefore } = counterOnLeader(LUFFY_LEADER, true);
  engine.resolveDecision('effectTargetSelection', { selectedIds: [engine.leader('south')] }, 'south');
  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, lifeBefore, 'the +2000 still applies');
  assert.equal(south.hand.length, handBefore - 1, 'only the Event left hand');
});

test('OP18-039 gives no power to a Leader with another name', () => {
  const { engine, handBefore, lifeBefore } = counterOnLeader(SAKAZUKI_LEADER, false);
  assert.equal(engine.hasPendingChoice('south'), false, 'no Monkey.D.Luffy to choose');
  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, lifeBefore - 1, 'the 5000 Leader took the 6000 attack');
  assert.equal(south.hand.length, handBefore + 1, 'Event out, one card drawn, one Life card in');
});

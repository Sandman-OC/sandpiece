// OP18-028 Chimney. What its printed text promises: as an Activate: Main, its
// player may rest 1 of their Gonbe and this Chimney to set their
// Monkey.D.Luffy Leader active.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CHIMNEY = 'OP18-028';
const GONBE = 'OP18-025';
const LUFFY_LEADER = 'OP13-001'; // Monkey.D.Luffy
const SAKAZUKI_LEADER = 'ST06-001'; // Sakazuki

function rested(engine: OnePieceTestEngine, cardId: string) {
  return engine.getView('south').players.south.characters.find((c) => c?.cardId === cardId)?.rested;
}

test('OP18-028 rests itself and a Gonbe to set a Monkey.D.Luffy Leader active', () => {
  const engine = OnePieceTestEngine.create({ leaderCardId: LUFFY_LEADER, character: [CHIMNEY, GONBE] }, { life: 5 });
  engine.declareAttack(engine.leader('south'), engine.leader('north'), 'south');
  assert.equal(engine.getView('south').players.south.leader.rested, true);

  engine.activateMain(engine.findCardInZone('south', 'character', CHIMNEY), 'south');
  if (engine.hasPendingChoice('south')) engine.acceptLeadingOptional('south');
  assert.equal(engine.getView('south').players.south.leader.rested, false, 'the Leader is active again');
  assert.equal(rested(engine, CHIMNEY), true);
  assert.equal(rested(engine, GONBE), true);
});

test('OP18-028 cannot be activated without an active Gonbe', () => {
  const engine = OnePieceTestEngine.create({ leaderCardId: LUFFY_LEADER, character: [CHIMNEY] }, { life: 5 });
  engine.declareAttack(engine.leader('south'), engine.leader('north'), 'south');
  const refused = engine.expectFailure({
    type: 'activateEffect',
    seat: 'south',
    sourceInstanceId: engine.findCardInZone('south', 'character', CHIMNEY),
    trigger: 'activateMain',
  });
  assert.equal(refused.accepted, false);
  assert.equal(engine.getView('south').players.south.leader.rested, true);
  assert.equal(rested(engine, CHIMNEY), false);
});

test('OP18-028 does not set another Leader active', () => {
  const engine = OnePieceTestEngine.create({ leaderCardId: SAKAZUKI_LEADER, character: [CHIMNEY, GONBE] }, { life: 5 });
  engine.declareAttack(engine.leader('south'), engine.leader('north'), 'south');
  engine.activateMain(engine.findCardInZone('south', 'character', CHIMNEY), 'south');
  if (engine.hasPendingChoice('south')) engine.acceptLeadingOptional('south');
  assert.equal(engine.getView('south').players.south.leader.rested, true);
});

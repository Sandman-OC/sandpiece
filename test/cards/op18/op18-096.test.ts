// OP18-096 I'll Make the Call, Event. What its printed text promises:
// - [Main] its player may rest 3 DON!! to play a Holy Knights of God Character card of
//   cost 6 or less from their trash;
// - [Counter] with 10 or more cards in their trash, their Leader or one Character gains
//   4000 power for the battle. The Event is trashed before its effect activates, so it
//   counts toward the 10 itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const EVENT = 'OP18-096';
const CERBERUS = 'OP18-085'; // Holy Knights of God, cost 1
const SHAMROCK = 'OP18-119'; // Holy Knights of God, cost 8
const KAROO = 'ST01-003'; // cost 1, untyped
const FRANKY = 'ST01-010';

test('OP18-096 rests 3 DON!! to play a Holy Knights of God Character of cost 6 or less from the trash', () => {
  const engine = OnePieceTestEngine.create({ hand: [EVENT], trash: [CERBERUS, SHAMROCK, KAROO], activeDon: 4 }, {});
  engine.play(EVENT, 'south');
  engine.resolveDecision('effectOptional', { optionId: 'yes' }, 'south');

  const south = engine.getView('south').players.south;
  assert.equal(south.restedDon, 4, 'one DON!! for the Event and three for its cost');
  const pick = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const cerberus = engine.findCardInZone('south', 'trash', CERBERUS);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [cerberus], 'the cost 8 Shamrock and untyped Karoo are not offered');
  engine.resolveDecision('effectPlaySelection', { selectedIds: [cerberus] }, 'south');
  assert.ok(engine.getView('south').players.south.characters.some((c) => c?.cardId === CERBERUS));
});

function counterWithTrash(trashCount: number) {
  const engine = OnePieceTestEngine.create(
    { hand: [EVENT], trash: Array(trashCount).fill(KAROO), activeDon: 1 },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.attack(FRANKY, engine.leader('south'), 'north');
  engine.resolveDecision('battleCounter', { selectedIds: [engine.findCardInZone('south', 'hand', EVENT)] }, 'south');
  return engine;
}

test('OP18-096 gives 4000 power for the battle when 9 cards in trash and the Event make 10', () => {
  const engine = counterWithTrash(9);
  engine.resolveDecision('effectTargetSelection', { selectedIds: [engine.leader('south')] }, 'south');
  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, 4, 'the 9000 power Leader held off the 6000 attack');
  assert.equal(engine.getState().capabilityHistory.length, 0);
});

test('OP18-096 gives no power when 8 cards in trash and the Event make only 9', () => {
  const engine = counterWithTrash(8);
  assert.equal(engine.hasPendingChoice('south'), false, 'no target is asked for');
  assert.equal(engine.getView('south').players.south.lifeCount, 3, 'the attack landed');
});

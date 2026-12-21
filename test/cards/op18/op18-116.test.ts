// OP18-116 Iron Body Empty Tree, Event. What its printed text promises:
// - [Counter] its player may trash a card from hand to give their Leader or one
//   Character 3000 more power for the battle;
// - [Trigger] if its owner's Leader's type includes CP, they may rest one opposing
//   Character.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const EVENT = 'OP18-116';
const LUCCI_LEADER = 'OP07-079'; // CP0 Leader
const KAROO = 'ST01-003';
const FRANKY = 'ST01-010'; // 6000 power
const URASHIMA = 'OP01-092';

test('OP18-116 trashes a hand card to give the Leader 3000 power for the battle only', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [EVENT, KAROO] },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.attack(FRANKY, engine.leader('south'), 'north');
  engine.resolveDecision('battleCounter', { selectedIds: [engine.findCardInZone('south', 'hand', EVENT)] }, 'south');
  engine.resolveDecision('effectOptional', { optionId: 'yes' }, 'south');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [engine.leader('south')] }, 'south');

  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, 4, 'the 8000 power Leader held off the 6000 attack');
  assert.ok(south.trash.some((c) => c.cardId === KAROO), 'Karoo paid the cost');
  assert.equal(south.leader.power, 5000, 'the bonus ended with the battle');
});

test('OP18-116 gives no power when its player declines to trash a card', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [EVENT, KAROO] },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.attack(FRANKY, engine.leader('south'), 'north');
  engine.resolveDecision('battleCounter', { selectedIds: [engine.findCardInZone('south', 'hand', EVENT)] }, 'south');
  engine.resolveDecision('effectOptional', { optionId: 'no' }, 'south');
  engine.resolveDecision('battleCounter', { selectedIds: [] }, 'south');

  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, 3, 'the attack landed');
  assert.ok(south.hand.some((c) => c.cardId === KAROO), 'Karoo stayed in hand');
});

function triggerEvent(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }, { cardId: URASHIMA, playedOnTurn: 0 }] },
    { leaderCardId, life: [EVENT, KAROO] },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');
  return engine;
}

test('OP18-116 [Trigger] rests an opposing Character', () => {
  const engine = triggerEvent(LUCCI_LEADER);
  engine.resolveDecision('effectTargetSelection', { selectedIds: [engine.findCardInZone('south', 'character', URASHIMA)] }, 'north');
  assert.equal(engine.getView('south').players.south.characters.find((c) => c?.cardId === URASHIMA)?.rested, true);
});

test('OP18-116 [Trigger] does nothing for a Leader whose type has no CP', () => {
  const engine = triggerEvent('OP13-001');
  assert.equal(engine.hasPendingChoice('north'), false);
  assert.equal(engine.getView('south').players.south.characters.find((c) => c?.cardId === URASHIMA)?.rested, false);
});

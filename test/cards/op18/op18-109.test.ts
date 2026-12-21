// OP18-109 Fukurou, Character. What its printed text promises:
// - it has Blocker;
// - [Trigger] if its owner's Leader's type includes CP, they K.O. or rest one opposing
//   Character of cost 6 or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const FUKUROU = 'OP18-109';
const LUCCI_LEADER = 'OP07-079'; // CP0 Leader
const KAROO = 'ST01-003';
const FRANKY = 'ST01-010'; // cost 4
const ZORO = 'ST14-013'; // cost 6
const URASHIMA = 'OP01-092'; // cost 7

test('OP18-109 can block an attack', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: FUKUROU, playedOnTurn: 0 }] },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.attack(FRANKY, engine.leader('south'), 'north');
  engine.resolveDecision('battleBlocker', { selectedIds: [engine.findCardInZone('south', 'character', FUKUROU)] }, 'south');
  assert.equal(engine.getView('south').players.south.lifeCount, 4, 'the Leader took no damage');
});

function triggerFukurou(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    {
      character: [
        { cardId: FRANKY, playedOnTurn: 0 },
        { cardId: ZORO, playedOnTurn: 0 },
        { cardId: URASHIMA, playedOnTurn: 0 },
      ],
    },
    { leaderCardId, life: [FUKUROU, KAROO] },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');
  return engine;
}

test('OP18-109 [Trigger] rests an opposing Character of cost 6 or less', () => {
  const engine = triggerFukurou(LUCCI_LEADER);
  engine.resolveDecision('effectActionChoice', { optionId: '1' }, 'north');
  const pick = engine.pendingDecision('effectTargetSelection', 'north').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const zoro = engine.findCardInZone('south', 'character', ZORO);
  const urashima = engine.findCardInZone('south', 'character', URASHIMA);
  assert.equal(pick.candidates.some((c) => c.ref.id === urashima), false, 'the cost 7 Urashima is not offered');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [zoro] }, 'north');
  assert.equal(engine.getView('south').players.south.characters.find((c) => c?.cardId === ZORO)?.rested, true);
});

test('OP18-109 [Trigger] can K.O. the Character instead', () => {
  const engine = triggerFukurou(LUCCI_LEADER);
  engine.resolveDecision('effectActionChoice', { optionId: '0' }, 'north');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [engine.findCardInZone('south', 'character', ZORO)] }, 'north');
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === ZORO));
});

test('OP18-109 [Trigger] does nothing for a Leader whose type has no CP', () => {
  const engine = triggerFukurou('OP13-001');
  assert.equal(engine.hasPendingChoice('north'), false);
});

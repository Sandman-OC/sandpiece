// OP18-113 Rob Lucci, Character. What its printed text promises:
// - when played and when K.O.'d, its player may trash the top card of the opponent's Life;
// - [Trigger] if its owner's Leader's type includes CP, they draw a card and may put a
//   Character of cost 8 or less, either side's, on the bottom of its owner's deck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const LUCCI = 'OP18-113'; // 10000 power
const LUCCI_LEADER = 'OP07-079'; // CP0 Leader
const KAROO = 'ST01-003';
const VIVI = 'ST01-009';
const FRANKY = 'ST01-010'; // cost 4
const JOHN_GIANT = 'OP05-044'; // cost 8
const LUFFY_10 = 'P-041'; // cost 10

test('OP18-113 trashes only the top opposing Life card when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [LUCCI], activeDon: 8 }, { life: [VIVI, KAROO, KAROO] });
  engine.play(LUCCI, 'south');

  const amount = engine.pendingDecision('effectRemoveFromLifeCount', 'south').steps[0];
  assert.equal(amount?.kind, 'chooseOption');
  if (amount?.kind !== 'chooseOption') return;
  assert.deepEqual(amount.options.map((o) => o.id), ['0', '1'], 'at most one card');
  engine.resolveDecision('effectRemoveFromLifeCount', { optionId: '1' }, 'south');

  const north = engine.getView('north').players.north;
  assert.equal(north.lifeCount, 2);
  assert.deepEqual(north.trash.map((c) => c.cardId), [VIVI], 'the top Life card went to the trash');
  assert.equal(north.hand.length, 0);
});

test('OP18-113 trashes the top opposing Life card when K.O.\'d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: LUCCI, playedOnTurn: 0, rested: true }] },
    { character: [{ cardId: LUFFY_10, playedOnTurn: 0 }], life: [VIVI, KAROO, KAROO], activeDon: 1 },
    { activeSeat: 'north' },
  );
  engine.attachDon(engine.findCardInZone('north', 'character', LUFFY_10), 1, 'north');
  engine.attack(LUFFY_10, engine.findCardInZone('south', 'character', LUCCI), 'north');
  engine.resolveDecision('effectRemoveFromLifeCount', { optionId: '1' }, 'south');

  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === LUCCI), 'Lucci was K.O.\'d');
  assert.equal(engine.getView('north').players.north.lifeCount, 2);
});

function triggerLucci(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    {
      character: [
        { cardId: FRANKY, playedOnTurn: 0 },
        { cardId: JOHN_GIANT, playedOnTurn: 0 },
        { cardId: LUFFY_10, playedOnTurn: 0 },
      ],
    },
    { leaderCardId, life: [LUCCI, KAROO], deck: [VIVI, KAROO] },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');
  return engine;
}

test('OP18-113 [Trigger] draws and sends a Character of cost 8 or less to the bottom of its owner\'s deck', () => {
  const engine = triggerLucci(LUCCI_LEADER);
  const pick = engine.pendingDecision('effectTargetSelection', 'north').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  assert.equal(pick.candidates.some((c) => c.ref.id === engine.findCardInZone('south', 'character', LUFFY_10)), false, 'cost 10 is too high');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [engine.findCardInZone('south', 'character', JOHN_GIANT)] }, 'north');

  const state = engine.getState();
  assert.equal(state.cards[state.players.south.deck.at(-1)!]!.cardId, JOHN_GIANT);
  assert.deepEqual(engine.getView('north').players.north.hand.map((c) => c.cardId), [VIVI]);
});

test('OP18-113 [Trigger] does nothing for a Leader whose type has no CP', () => {
  const engine = triggerLucci('OP13-001');
  assert.equal(engine.hasPendingChoice('north'), false);
  assert.equal(engine.getView('north').players.north.hand.length, 0);
});

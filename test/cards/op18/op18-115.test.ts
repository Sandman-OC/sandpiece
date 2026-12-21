// OP18-115 Ten Finger Pistol, Event. What its printed text promises:
// - [Main] its player may K.O. an opposing Character of cost 5 or less;
// - [Trigger] if its owner's Leader's type includes CP, they draw a card and may put a
//   Character of cost 7 or less, either side's, on the bottom of its owner's deck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const EVENT = 'OP18-115';
const LUCCI_LEADER = 'OP07-079'; // CP0 Leader
const KAROO = 'ST01-003';
const VIVI = 'ST01-009';
const FRANKY = 'ST01-010'; // cost 4
const ZORO = 'ST14-013'; // cost 6
const URASHIMA = 'OP01-092'; // cost 7
const LUFFY_10 = 'P-041'; // cost 10

test('OP18-115 K.O.s an opposing Character of cost 5 or less', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [EVENT], activeDon: 4 },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }, { cardId: ZORO, playedOnTurn: 0 }] },
  );
  engine.play(EVENT, 'south');

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const franky = engine.findCardInZone('north', 'character', FRANKY);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [franky], 'the cost 6 Zoro is not offered');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [franky] }, 'south');
  assert.ok(engine.getView('north').players.north.trash.some((c) => c.cardId === FRANKY));
});

function triggerEvent(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    {
      character: [
        { cardId: FRANKY, playedOnTurn: 0 },
        { cardId: URASHIMA, playedOnTurn: 0 },
        { cardId: LUFFY_10, playedOnTurn: 0 },
      ],
    },
    { leaderCardId, life: [EVENT, KAROO], deck: [VIVI, KAROO] },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');
  return engine;
}

test('OP18-115 [Trigger] draws and sends a Character of cost 7 or less to the bottom of its owner\'s deck', () => {
  const engine = triggerEvent(LUCCI_LEADER);
  const pick = engine.pendingDecision('effectTargetSelection', 'north').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const urashima = engine.findCardInZone('south', 'character', URASHIMA);
  assert.ok(pick.candidates.some((c) => c.ref.id === urashima), 'cost 7 is allowed');
  assert.equal(pick.candidates.some((c) => c.ref.id === engine.findCardInZone('south', 'character', LUFFY_10)), false, 'cost 10 is not');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [urashima] }, 'north');

  const state = engine.getState();
  assert.equal(state.cards[state.players.south.deck.at(-1)!]!.cardId, URASHIMA);
  assert.deepEqual(engine.getView('north').players.north.hand.map((c) => c.cardId), [VIVI]);
});

test('OP18-115 [Trigger] does nothing for a Leader whose type has no CP', () => {
  const engine = triggerEvent('OP13-001');
  assert.equal(engine.hasPendingChoice('north'), false);
  assert.equal(engine.getView('north').players.north.hand.length, 0);
});

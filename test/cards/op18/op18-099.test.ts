// OP18-099 Kaku, Character. What its printed text promises:
// - when played, its player may put a card whose type includes CP from hand face-up on
//   the top or bottom of their Life;
// - [Trigger] if its owner's Leader's type includes CP, they draw a card and may put a
//   Character of cost 8 or less, either side's, on the bottom of its owner's deck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const KAKU = 'OP18-099';
const LUCCI_LEADER = 'OP07-079'; // CP0 Leader
const KUMADORI = 'OP03-082'; // CP9 Character, no effect
const KAROO = 'ST01-003'; // untyped
const FRANKY = 'ST01-010'; // cost 4
const JOHN_GIANT = 'OP05-044'; // cost 8
const LUFFY_10 = 'P-041'; // cost 10

test('OP18-099 puts a CP card from hand face-up on the bottom of Life when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [KAKU, KUMADORI, KAROO], activeDon: 7 }, {});
  engine.play(KAKU, 'south');

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const kumadori = engine.findCardInZone('south', 'hand', KUMADORI);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [kumadori], 'the untyped Karoo is not offered');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [kumadori] }, 'south');
  engine.resolveDecision('effectLifePosition', { optionId: 'bottom' }, 'south');

  const state = engine.getState();
  const life = state.players.south.life;
  assert.equal(life.length, 5);
  const bottom = state.cards[life[life.length - 1]!]!;
  assert.equal(bottom.cardId, KUMADORI, 'placed at the bottom');
  assert.equal(bottom.faceUp, true, 'face-up');
  assert.deepEqual(engine.getView('south').players.south.hand.map((c) => c.cardId), [KAROO]);
});

function triggerKaku(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    {
      character: [
        { cardId: FRANKY, playedOnTurn: 0 },
        { cardId: JOHN_GIANT, playedOnTurn: 0 },
        { cardId: LUFFY_10, playedOnTurn: 0 },
      ],
    },
    { leaderCardId, life: [KAKU, KAROO] },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');
  return engine;
}

test('OP18-099 [Trigger] draws and sends a Character of cost 8 or less to the bottom of its owner\'s deck', () => {
  const engine = triggerKaku(LUCCI_LEADER);
  const pick = engine.pendingDecision('effectTargetSelection', 'north').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const giant = engine.findCardInZone('south', 'character', JOHN_GIANT);
  const franky = engine.findCardInZone('south', 'character', FRANKY);
  assert.deepEqual(new Set(pick.candidates.map((c) => c.ref.id)), new Set([giant, franky]), 'the cost 10 Luffy is not offered');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [giant] }, 'north');

  const state = engine.getState();
  assert.equal(state.cards[state.players.south.deck.at(-1)!]!.cardId, JOHN_GIANT, 'at the bottom of its owner\'s deck');
  assert.equal(engine.getView('north').players.north.hand.length, 1, 'drew a card');
  assert.equal(state.capabilityHistory.length, 0);
});

test('OP18-099 [Trigger] does nothing for a Leader whose type has no CP', () => {
  const engine = triggerKaku('OP13-001');
  assert.equal(engine.hasPendingChoice('north'), false);
  assert.equal(engine.getView('north').players.north.hand.length, 0, 'no card drawn');
  assert.equal(engine.getView('south').players.south.characters.filter(Boolean).length, 3);
});

// OP18-103 Jabra, Character. What its printed text promises:
// - when K.O.'d, its player may put the top card of their deck on top of their Life,
//   then may trash the top card of the opponent's Life;
// - [Trigger] if its owner's Leader's type includes CP, they draw a card and may put a
//   Character of cost 8 or less, either side's, on the bottom of its owner's deck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const JABRA = 'OP18-103';
const LUCCI_LEADER = 'OP07-079'; // CP0 Leader
const ROBIN = 'ST01-008';
const KAROO = 'ST01-003';
const VIVI = 'ST01-009';
const FRANKY = 'ST01-010'; // cost 4
const JOHN_GIANT = 'OP05-044'; // cost 8
const LUFFY_10 = 'P-041'; // cost 10

test('OP18-103 adds the top deck card to Life and trashes one opposing Life card when K.O.\'d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: JABRA, playedOnTurn: 0, rested: true }], deck: [ROBIN, KAROO] },
    { character: [{ cardId: LUFFY_10, playedOnTurn: 0 }], life: [VIVI, KAROO, KAROO] },
    { activeSeat: 'north' },
  );
  engine.attack(LUFFY_10, engine.findCardInZone('south', 'character', JABRA), 'north');
  engine.resolveDecision('effectAddToLifeFromDeck', { optionId: '1' }, 'south');
  engine.resolveDecision('effectRemoveFromLifeCount', { optionId: '1' }, 'south');

  const state = engine.getState();
  assert.equal(state.players.south.life.length, 5);
  assert.equal(state.cards[state.players.south.life[0]!]!.cardId, ROBIN, 'the top deck card went on top of Life');
  const north = engine.getView('north').players.north;
  assert.equal(north.lifeCount, 2, 'only one opposing Life card was trashed');
  assert.deepEqual(north.trash.map((c) => c.cardId), [VIVI], 'it was the top one, and it went to the trash');
  assert.equal(north.hand.length, 0);
});

test('OP18-103 [Trigger] draws and sends a Character of cost 8 or less to the bottom of its owner\'s deck', () => {
  const engine = OnePieceTestEngine.create(
    {
      character: [
        { cardId: FRANKY, playedOnTurn: 0 },
        { cardId: JOHN_GIANT, playedOnTurn: 0 },
        { cardId: LUFFY_10, playedOnTurn: 0 },
      ],
    },
    { leaderCardId: LUCCI_LEADER, life: [JABRA, KAROO], deck: [VIVI, KAROO] },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');

  const pick = engine.pendingDecision('effectTargetSelection', 'north').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const giant = engine.findCardInZone('south', 'character', JOHN_GIANT);
  assert.equal(pick.candidates.some((c) => c.ref.id === engine.findCardInZone('south', 'character', LUFFY_10)), false, 'cost 10 is too high');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [giant] }, 'north');

  const state = engine.getState();
  assert.equal(state.cards[state.players.south.deck.at(-1)!]!.cardId, JOHN_GIANT);
  assert.deepEqual(engine.getView('north').players.north.hand.map((c) => c.cardId), [VIVI]);
});

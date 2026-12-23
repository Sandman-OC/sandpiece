// The Suggestions panel's deck types, from the card-play suggestions part of
// the coaching plan: the computer's likely deck types for its Leader, from
// the cards of its the player's seat has seen, as that seat's memory keeps
// them, never from cards the player has not seen; Confirmed at 90% or more.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestMatchState, type MatchState } from '@tcg/op-engine';
import type { Match } from '../src/engine/adapter.ts';
import { BotMemory } from '../src/bots/host.ts';
import { savedDeckTypes, typeShares } from '../src/field/deck-types.ts';
import { coachTypes, CONFIRMED_SHARE } from '../src/game/coach.ts';

const ROCKS = 'OP17-039';
// Rocks lists' Characters the field's deck types are named by (test/deck-types.test.ts).
const KAIDO = 'OP17-042';
const STREUSEN = 'OP17-050';
const DON_MARLON = 'OP17-052';
const WANG_ZHI = 'OP17-041';

/** North plays Rocks with Kaido, Don Marlon and Streusen on the board and two cards in hand. */
function rocksMatch(hand: readonly string[]): Match {
  const state = createTestMatchState(
    { leaderCardId: 'ST01-001', life: 3, hand: 2 },
    { leaderCardId: ROCKS, character: [{ cardId: KAIDO }, { cardId: DON_MARLON }, { cardId: STREUSEN }], life: 4, hand: hand.length },
    { activeSeat: 'south', seed: 'coach' },
  ) as MatchState;
  const copy = structuredClone(state);
  copy.players.north.hand.forEach((id, i) => (copy.cards[id]!.cardId = hand[i]!));
  return { state: copy };
}

test('deck types count only the cards the seat has seen, and confirm a type at 90% or more', () => {
  const a = coachTypes(rocksMatch([WANG_ZHI, WANG_ZHI]), 'south', new BotMemory());
  const b = coachTypes(rocksMatch([STREUSEN, KAIDO]), 'south', new BotMemory());
  assert.deepEqual(b, a, "north's unseen hand changed the deck types");
  assert.ok(a);
  assert.equal(a.seen, 3);
  const expected = typeShares(savedDeckTypes(ROCKS), new Map([[KAIDO, 1], [DON_MARLON, 1], [STREUSEN, 1]]));
  assert.deepEqual(a.types.map((t) => t.share), expected.shares);
  assert.equal(a.fitsNoList, false);
  assert.ok(a.confirmed !== null && a.types[a.confirmed]!.share >= CONFIRMED_SHARE);
  // Before any of north's cards is seen, no type of Rocks is confirmed.
  const none = createTestMatchState({ leaderCardId: 'ST01-001', life: 3, hand: 2 }, { leaderCardId: ROCKS, life: 4, hand: 2 }, { activeSeat: 'south', seed: 'coach' });
  assert.equal(coachTypes({ state: none }, 'south', new BotMemory())!.confirmed, null);
});

test("a card the seat saw keeps counting after it goes back to the other player's hand", () => {
  const memory = new BotMemory();
  const seen = rocksMatch([WANG_ZHI, WANG_ZHI]);
  assert.equal(coachTypes(seen, 'south', memory)!.seen, 3);
  // Kaido is returned to north's hand, where south cannot see it.
  const state = structuredClone(seen.state);
  const kaido = state.players.north.characterArea.find((id) => id !== null && state.cards[id]!.cardId === KAIDO)!;
  state.players.north.characterArea = state.players.north.characterArea.map((id) => (id === kaido ? null : id));
  state.players.north.hand.push(kaido);
  state.cards[kaido]!.zone = 'hand';
  state.cards[kaido]!.publicKnowledge = false;
  const after = coachTypes({ state }, 'south', memory)!;
  assert.equal(after.seen, 3);
  assert.equal(coachTypes({ state }, 'south', new BotMemory())!.seen, 2);
});

test('a Leader with no tournament list gets no deck types', () => {
  const state = createTestMatchState({ leaderCardId: 'ST01-001', life: 3, hand: 2 }, { leaderCardId: 'ST03-001', life: 4, hand: 2 }, { activeSeat: 'south', seed: 'coach' });
  assert.equal(savedDeckTypes('ST03-001').length, 0);
  assert.equal(coachTypes({ state }, 'south', new BotMemory()), null);
});

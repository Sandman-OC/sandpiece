// The board's rule that only the player's own view reaches the screen: what
// the game worker sends the page must not depend on the cards the player
// cannot see. Two positions that differ only in those cards must give the
// page the same snapshot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { MatchState } from '@tcg/op-engine';
import { createMatch, type Match } from '../src/engine/adapter.ts';
import { playOut } from '../src/engine/playout.ts';
import { deckFor } from '../src/game/decks.ts';
import { playerSnapshot } from '../src/game/host.ts';
import type { GameSettings } from '../src/game/protocol.ts';

const settings: GameSettings = {
  seed: 'host-test',
  player: { kind: 'ready', id: 'red-aggro' },
  computer: { kind: 'ready', id: 'yellow-trigger' },
  level: 'easy',
  order: 'first',
};

function midGame(): Match {
  const start = createMatch({
    seed: settings.seed,
    firstPlayer: 'south',
    players: { south: deckFor(settings.player, 'a'), north: deckFor(settings.computer, 'b') },
  });
  const match = playOut(start, { seed: settings.seed, maxMoves: 400, until: (m) => m.state.turnNumber >= 5 }).match;
  // The player's turn, so the snapshot carries the player's legal moves too.
  assert.equal(match.state.status, 'active');
  assert.equal(match.state.activeSeat, 'south');
  return match;
}

/** Swaps the printed cards behind two instances, leaving everything else as it was. */
function swapCards(match: Match, a: string, b: string): Match {
  const state = structuredClone(match.state) as MatchState;
  const cardA = state.cards[a]!.cardId;
  state.cards[a]!.cardId = state.cards[b]!.cardId;
  state.cards[b]!.cardId = cardA;
  return { state };
}

/** Two instances in the given zones whose printed cards differ. */
function differingPair(match: Match, first: string[], second: string[]): [string, string] {
  for (const a of first) {
    for (const b of second) {
      if (a !== b && match.state.cards[a]!.cardId !== match.state.cards[b]!.cardId) return [a, b];
    }
  }
  throw new Error('No two differing cards to swap.');
}

const page = (match: Match) => JSON.stringify(playerSnapshot(match, settings));

test('the page gets the same snapshot whatever the computer holds in hand, deck and Life', () => {
  const match = midGame();
  const north = match.state.players.north;
  assert.ok(north.hand.length > 0 && north.deck.length > 0 && north.life.length > 0);
  const swaps: [string, string][] = [
    differingPair(match, north.hand, north.deck),
    differingPair(match, north.life, north.deck),
    differingPair(match, north.hand, north.life),
  ];
  for (const [a, b] of swaps) assert.equal(page(swapCards(match, a, b)), page(match), `swapping ${a} and ${b}`);
});

test("the page gets the same snapshot whatever order the player's own deck is in", () => {
  const match = midGame();
  const deck = match.state.players.south.deck;
  const [a, b] = differingPair(match, deck.slice(0, 1), deck.slice(1));
  assert.equal(page(swapCards(match, a, b)), page(match));
});

test("the page's snapshot does change with the player's own hand", () => {
  const match = midGame();
  const south = match.state.players.south;
  const [a, b] = differingPair(match, south.hand, south.deck);
  assert.notEqual(page(swapCards(match, a, b)), page(match));
});

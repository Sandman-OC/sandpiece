// The engine adapter the approved plan asks for: create a match, list legal
// moves, apply a move and a per-seat player view, all seeded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMove,
  createMatch,
  legalMoves,
  playerView,
  seatsToMove,
  type Match,
} from '../src/engine/adapter.ts';
import { buildDeck } from '../src/engine/decks.ts';
import { playOut } from '../src/engine/playout.ts';

// Two starter-deck Leaders: Zoro (red) against Crocodile (blue).
const SOUTH = 'ST01-001';
const NORTH = 'ST03-001';

function match(seed: string, firstPlayer?: 'south' | 'north'): Match {
  return createMatch({
    seed,
    ...(firstPlayer ? { firstPlayer } : {}),
    players: { south: buildDeck(SOUTH, 'adapter-test'), north: buildDeck(NORTH, 'adapter-test') },
  });
}

test('the same seed and the same moves replay the same game', () => {
  const a = playOut(match('replay'), { seed: 'replay', maxMoves: 60 });
  const b = playOut(match('replay'), { seed: 'replay', maxMoves: 60 });
  assert.equal(a.moves, 60);
  assert.deepEqual(
    a.history.map((m) => m.id),
    b.history.map((m) => m.id),
  );
  assert.deepEqual(a.match.state.players, b.match.state.players);
});

test('a different seed shuffles the decks differently', () => {
  const deckOrder = (m: Match) => m.state.players.south.deck.map((id) => m.state.cards[id]!.cardId);
  assert.notDeepEqual(deckOrder(match('one')), deckOrder(match('two')));
});

test('without a first player, setup starts with Jo-Ken-Po for both seats', () => {
  const m = match('setup');
  assert.deepEqual(seatsToMove(m), ['south', 'north']);
  assert.deepEqual(
    legalMoves(m, 'south').map((move) => move.command.type),
    ['chooseJoKenPo', 'chooseJoKenPo', 'chooseJoKenPo'],
  );
});

test('a chosen first player takes the first turn', () => {
  let m = match('first', 'north');
  // Both keep their hands; the first player then starts the game.
  for (const seat of ['north', 'south'] as const) {
    m = applyMove(m, legalMoves(m, seat).find((x) => x.command.type === 'keepHand')!).match;
  }
  m = applyMove(m, legalMoves(m, 'north').find((x) => x.command.type === 'startGame')!).match;
  assert.equal(m.state.status, 'active');
  assert.equal(m.state.activeSeat, 'north');
});

test('every move listed in a position is one the engine accepts', () => {
  // Positions from a seeded game, taken every few moves so setup, the main
  // phase and battle prompts are all among them.
  const game = playOut(match('positions'), { seed: 'positions', maxMoves: 120 });
  let m = match('positions');
  let checked = 0;
  for (const [i, move] of game.history.entries()) {
    if (i % 6 === 0) {
      for (const seat of seatsToMove(m)) {
        for (const candidate of legalMoves(m, seat)) {
          const result = applyMove(m, candidate);
          assert.ok(result.accepted, `${candidate.label} was refused: ${result.reason}`);
          checked++;
        }
      }
    }
    m = applyMove(m, move).match;
  }
  assert.ok(checked > 50, `only ${checked} moves were checked`);
});

test('a refused move leaves the match unchanged', () => {
  const m = match('refused');
  const result = applyMove(m, { type: 'endTurn', seat: 'south' });
  assert.equal(result.accepted, false);
  assert.equal(result.match, m);
});

test("a player's view shows their own hand but not the opponent's hand or either deck", () => {
  let m = match('view', 'south');
  for (const seat of ['south', 'north'] as const) {
    m = applyMove(m, legalMoves(m, seat).find((x) => x.command.type === 'keepHand')!).match;
  }
  const view = playerView(m, 'south');
  assert.equal(view.players.south.hand.length, 5);
  assert.ok(view.players.south.hand.every((c) => !c.hidden && c.cardId !== null));
  assert.equal(view.players.north.handCount, 5);
  assert.ok(view.players.north.hand.every((c) => c.hidden && c.cardId === null));
  assert.ok(view.players.north.life.every((c) => c.cardId === null));
  assert.ok(!JSON.stringify(view).includes(m.state.players.north.deck[0]!));
});

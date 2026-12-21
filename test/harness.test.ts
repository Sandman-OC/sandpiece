// The plan's two engine checks, each on a few cards and games so they run on
// every change: every card is played with no engine error, and seeded
// computer games finish with no illegal move. `npm run test:cards` and
// `npm run test:games` run them in full.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playCard } from '../scripts/play-every-card.ts';
import { pairing, playGame } from '../scripts/computer-games.ts';
import { leaders, standardLeaders, validateDeck, buildDeck } from '../src/engine/decks.ts';

test('every Leader but the event-only one gets a legal seeded deck', () => {
  for (const leader of standardLeaders()) {
    const result = validateDeck(buildDeck(leader.id, 'decks'));
    assert.ok(result.valid, `${leader.id}: ${result.rules.filter((r) => !r.passed).map((r) => r.message).join('; ')}`);
  }
});

test('the computer games walk every Leader within the first round of games', () => {
  const ids = leaders().map((l) => l.id);
  const south = new Set(ids.map((_, game) => pairing(game, ids)[0]));
  const north = new Set(ids.map((_, game) => pairing(game, ids)[1]));
  assert.equal(south.size, ids.length);
  assert.equal(north.size, ids.length);
});

// One card for each way the harness plays a card.
const SAMPLE: [string, string][] = [
  ['ST01-012', 'main'], // a Character
  ['OP02-024', 'main'], // a Stage
  ['OP01-029', 'counter'], // a [Counter] Event
  ['ST01-001', 'leader'],
  ['DON-001', 'don'],
];

for (const [cardId, way] of SAMPLE) {
  test(`${cardId} is played as ${way} with no engine error`, () => {
    const result = playCard(cardId);
    assert.equal(result.played, way, result.notPlayed);
    assert.deepEqual(result.problems, []);
  });
}

test('a seeded computer game finishes with no illegal move', () => {
  const result = playGame(0, 'harness-test');
  assert.equal(result.finished, true, JSON.stringify(result.problems));
  assert.deepEqual(result.problems, []);
});

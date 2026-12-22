// The deck roulette, from the approved coaching plan's deck-roulette part:
// its pairings come from the run's seed and spread evenly over the picked
// decks, each deck of a pair goes first once, and the grid tallies each
// deck's record against each other from the games played.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { playArenaGame, wilson, type ArenaGame } from '../src/arena/arena.ts';
import { arenaDecks, gauntletDecks } from '../src/arena/decks.ts';
import { rouletteGrid, roulettePair, tournamentRecord, type Score } from '../src/arena/roulette.ts';
import { fieldMatchups } from '../src/field/matchups.ts';

const gauntlet = gauntletDecks();
const pairs = (seed: string, rounds: number, decks = gauntlet) => Array.from({ length: rounds }, (_, r) => roulettePair(seed, r, decks).map((d) => d.key));

test('the same seed draws the same pairs, another seed other pairs, and a pair is never one deck twice', () => {
  const first = pairs('tuesday', 60);
  assert.deepEqual(pairs('tuesday', 60), first);
  assert.notDeepEqual(pairs('wednesday', 60), first);
  for (const [x, y] of first) assert.notEqual(x, y);
});

for (const count of [8, 7]) {
  test(`over ${count} decks, each cycle plays every pair once and each round of pairs leaves no deck two pairs ahead of another`, () => {
    const decks = gauntlet.slice(0, count);
    const perCycle = (count * (count - 1)) / 2;
    const drawn = pairs('even', 3 * perCycle, decks);
    for (let c = 0; c < 3; c++) {
      const seen = new Set(drawn.slice(c * perCycle, (c + 1) * perCycle).map((p) => [...p].sort().join(' ')));
      assert.equal(seen.size, perCycle);
    }
    // A round is floor(count / 2) pairs that share no deck; an odd count sits one deck out each round.
    const round = Math.floor(count / 2);
    const played = new Map(decks.map((d) => [d.key, 0]));
    drawn.forEach((pair, i) => {
      for (const key of pair) played.set(key, played.get(key)! + 1);
      if ((i + 1) % round !== 0) return;
      const counts = [...played.values()];
      assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `after round ${(i + 1) / round}: ${counts.join(', ')}`);
    });
  });
}

test('a roulette game pair swaps the decks and each deck goes first once', () => {
  const decks = arenaDecks().filter((d) => d.key === 'ready/red-aggro' || d.key === 'ready/blue-control');
  const setup = { a: 'level/medium', b: 'level/medium', games: 2, seed: 'roulette-test', decks, bots: [], roulette: true };
  const [one, two] = [playArenaGame(setup, 0), playArenaGame(setup, 1)];
  assert.deepEqual(two.deckKeys, { south: one.deckKeys.north, north: one.deckKeys.south });
  assert.notEqual(one.deckKeys[one.first], two.deckKeys[two.first]);
});

// Twelve medium games of the roulette between three ready-made decks, as
// playArenaGame played them (seed roulette-fixture), without their times.
const fixture: ArenaGame[] = JSON.parse(readFileSync(new URL('./fixtures/roulette-games.json', import.meta.url), 'utf8')).map((g: Omit<ArenaGame, 'ms'>) => ({ ...g, ms: 0 }));

test('the grid tallies each deck against each other and ranks the decks by overall rate', () => {
  const decks = ['ready/red-aggro', 'ready/blue-control', 'ready/green-midrange'].map((key) => arenaDecks().find((d) => d.key === key)!);
  const grid = rouletteGrid(fixture, decks);
  const [red, blue, green] = ['ready/red-aggro', 'ready/blue-control', 'ready/green-midrange'];
  const wl = (row: string, column: string) => [grid.cells[row]![column]!.wins, grid.cells[row]![column]!.losses];
  // Counted by hand from the fixture's winners: red won all four against blue and three of four against green; blue three of four against green.
  assert.deepEqual(wl(red!, blue!), [4, 0]);
  assert.deepEqual(wl(blue!, red!), [0, 4]);
  assert.deepEqual(wl(red!, green!), [3, 1]);
  assert.deepEqual(wl(green!, red!), [1, 3]);
  assert.deepEqual(wl(blue!, green!), [3, 1]);
  assert.deepEqual(wl(green!, blue!), [1, 3]);
  assert.deepEqual(
    grid.ranking.map((s) => [s.key, s.wins, s.losses, s.undecided]),
    [
      [red, 7, 1, 0],
      [blue, 3, 5, 0],
      [green, 2, 6, 0],
    ],
  );
  assert.equal(grid.ranking[0]!.rate, 7 / 8);
  assert.deepEqual(grid.ranking[0]!.interval, wilson(7, 8));
});

test("a tournament record reads the two Leaders' pair from either side, and none for a mirror or a pair never played", () => {
  // From src/field/matchups.json: OP13-004 against OP14-020 went 81 won, 82 lost, 1 double loss.
  const matchups = { ...fieldMatchups, pairs: fieldMatchups.pairs.filter((p) => p.leaders.join() === 'OP13-004,OP14-020') };
  assert.deepEqual(pick(tournamentRecord('OP13-004', 'OP14-020', matchups)), [81, 82, 1]);
  assert.deepEqual(pick(tournamentRecord('OP14-020', 'OP13-004', matchups)), [82, 81, 1]);
  assert.equal(tournamentRecord('OP13-004', 'OP13-004', matchups), null);
  assert.equal(tournamentRecord('OP13-004', 'OP01-001', matchups), null);
});

const pick = (s: Score | null) => (s ? [s.wins, s.losses, s.undecided] : null);

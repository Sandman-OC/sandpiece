// Match results for the field, as the approved plan for coaching and matchup
// tools asks (part 1): each event's pairings are joined to the players'
// Leaders through its standings and counted Leader against Leader, mirrors
// apart and byes skipped. The fixtures are two real events' standings and
// pairings from Limitless, with player names left out and ids replaced by
// numbers; the totals below were counted by hand from them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { countMatchups, type EventResults } from '../src/field/results.ts';

const event = (id: string): EventResults => ({
  standings: JSON.parse(readFileSync(`test/fixtures/limitless/${id}-standings.json`, 'utf8')),
  pairings: JSON.parse(readFileSync(`test/fixtures/limitless/${id}-pairings.json`, 'utf8')),
});
// 9 players, 3 Swiss rounds: 15 pairings, 3 of them byes.
const swiss = event('6a93fcddabb9482237503baa');
// 14 players, 4 Swiss rounds and a top 4: 31 pairings, no byes.
const topCut = event('6ad30a6b115c12b73a5a5e5b');

const pair = (counts: ReturnType<typeof countMatchups>, a: string, b: string) => counts.pairs.find((p) => p.leaders[0] === a && p.leaders[1] === b);

test('an event with byes counts each match once, by Leader pair, and no bye', () => {
  const counts = countMatchups([swiss]);
  assert.equal(counts.events, 1);
  assert.equal(counts.matches, 12);
  assert.equal(counts.unknown, 0);
  assert.deepEqual(
    counts.pairs.map((p) => [p.leaders.join(' '), p.wins, p.losses]),
    [
      ['OP09-062 OP14-020', 2, 0],
      ['OP09-062 OP15-058', 1, 0],
      ['OP10-003 OP15-058', 0, 1],
      ['OP10-003 OP17-039', 0, 1],
      ['OP13-004 OP14-020', 1, 0],
      ['OP13-004 OP17-058', 0, 1],
      ['OP14-020 OP15-058', 0, 1],
      ['OP14-020 OP17-039', 1, 0],
      ['OP14-020 OP17-058', 1, 0],
      ['OP17-039 OP17-058', 0, 1],
    ],
  );
  assert.ok(counts.pairs.every((p) => p.ties === 0 && p.doubleLosses === 0));
  // The round-2 match between the two Robin (OP09-062) players.
  assert.deepEqual(counts.mirrors, [{ leader: 'OP09-062', matches: 1, ties: 0, doubleLosses: 0 }]);
});

test('top-cut matches count, and two events add up pair by pair', () => {
  const one = countMatchups([topCut]);
  assert.equal(one.matches, 31);
  assert.deepEqual(one.mirrors, []);
  // Buggy (OP09-042) beat Kaido (OP17-058) in rounds 2 and 4 and the top 4, and lost in round 3.
  assert.deepEqual(pair(one, 'OP09-042', 'OP17-058'), { leaders: ['OP09-042', 'OP17-058'], wins: 3, losses: 1, ties: 0, doubleLosses: 0 });
  // Robin (EB05-010) beat Buggy in round 1 and lost to it in round 4 and the final.
  assert.deepEqual(pair(one, 'EB05-010', 'OP09-042'), { leaders: ['EB05-010', 'OP09-042'], wins: 1, losses: 2, ties: 0, doubleLosses: 0 });
  assert.deepEqual(pair(one, 'OP17-039', 'OP17-058'), { leaders: ['OP17-039', 'OP17-058'], wins: 2, losses: 1, ties: 0, doubleLosses: 0 });

  const both = countMatchups([swiss, topCut]);
  assert.equal(both.events, 2);
  assert.equal(both.matches, 12 + 31);
  // Rocks (OP17-039) against Kaido: 0-1 at the first event, 2-1 at the second.
  assert.deepEqual(pair(both, 'OP17-039', 'OP17-058'), { leaders: ['OP17-039', 'OP17-058'], wins: 2, losses: 2, ties: 0, doubleLosses: 0 });
});

test('the counts name Leaders and numbers only, never a player', () => {
  // Every string in the counts is a Leader's card number or one of the file's own keys.
  const strings = JSON.stringify(countMatchups([swiss, topCut])).match(/"[^"]*"/g)!;
  for (const value of strings) {
    assert.match(value, /^"([A-Z]{1,3}\d{0,2}-\d{3}|leaders|wins|losses|ties|doubleLosses|events|matches|unknown|pairs|mirrors|leader)"$/);
  }
});

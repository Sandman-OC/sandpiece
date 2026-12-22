// The Replays page's Your matchups table, as the approved plan for coaching
// and matchup tools asks (part matchup-arena): your won and lost against
// each opponent Leader from the saved replays, by level. The records are
// shaped as the game saves them, with the Leaders of the saved field.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Level } from '../src/game/protocol.ts';
import type { GameRecord } from '../src/replay/record.ts';
import { yourMatchups } from '../src/replay/matchups.ts';

const ROCKS = 'OP17-039';
const IMU = 'OP13-079';
let n = 0;
function record(computer: string, level: Level, winner: 'player' | 'computer' | 'draw' | null): GameRecord {
  n++;
  return {
    format: 1,
    id: `r${n}`,
    version: 'development',
    startedAt: `2026-12-2${n % 10}T09:00:00.000Z`,
    settings: { seed: `s${n}`, player: { kind: 'ready', id: 'red-aggro' }, computer: { kind: 'field', leaderId: computer, variants: 'real' }, level, order: 'first' },
    decks: { player: { leader: 'ST01-001', main: [] }, computer: { leader: computer, main: [] } },
    commands: [],
    turns: 7,
    result: winner === null ? null : { winner, reason: winner === 'draw' ? 'draw' : 'leaderDamage' },
  };
}

test('your matchups count won and lost against each Leader by level, leaving out draws and unfinished games', () => {
  const records = [
    record(ROCKS, 'easy', 'player'),
    record(ROCKS, 'easy', 'player'),
    record(ROCKS, 'easy', 'computer'),
    record(ROCKS, 'hard', 'computer'),
    record(ROCKS, 'hard', 'draw'),
    record(ROCKS, 'pro', null),
    record(IMU, 'medium', 'player'),
  ];
  assert.deepEqual(yourMatchups(records), [
    { leader: ROCKS, levels: { easy: { won: 2, lost: 1 }, hard: { won: 0, lost: 1 } }, total: { won: 2, lost: 2 } },
    { leader: IMU, levels: { medium: { won: 1, lost: 0 } }, total: { won: 1, lost: 0 } },
  ]);
  assert.deepEqual(yourMatchups([record(IMU, 'easy', null)]), []);
});

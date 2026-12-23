// Replays of games against the computer, as the approved replay plan asks:
// a seeded game rebuilt from its saved record reaches the live game's final
// state; a move a later Sandpiece refuses stops the replay there and says the
// replay came from an older version; and the browser keeps every game, the
// newest 50 and any starred beyond them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computerFor } from '../src/game/computer.ts';
import { GameHost, PLAYER_SEAT } from '../src/game/host.ts';
import type { GameSettings } from '../src/game/protocol.ts';
import { rebuild } from '../src/replay/rebuild.ts';
import { parseRecord, RECORD_FORMAT, type GameRecord } from '../src/replay/record.ts';
import { KEPT, overflow } from '../src/replay/storage.ts';

const settings: GameSettings = {
  seed: 'replay-test',
  player: { kind: 'ready', id: 'red-aggro' },
  computer: { kind: 'ready', id: 'yellow-trigger' },
  level: 'easy',
  order: 'second',
};

/** A whole game on the host, the player's seat played by the medium bot. */
function playedGame(): GameHost {
  const host = new GameHost(settings, new Date('2026-12-20T09:00:00Z'));
  const player = computerFor('medium', 'replay-test:player');
  for (let moves = 0; moves < 3000 && !host.finished; moves++) {
    if (host.computerToMove()) host.stepComputer();
    else assert.ok(host.play(player.choose({ state: host.state }, PLAYER_SEAT)), host.snapshot().refusal ?? '');
  }
  assert.ok(host.finished, 'the game ends');
  return host;
}

const game = playedGame();
// As the page saves it: JSON text in local storage, read back.
const saved = (): GameRecord => parseRecord(JSON.stringify(game.record));

test("a seeded game rebuilt from its saved record reaches the live game's final state", () => {
  const record = saved();
  assert.ok(record.result, 'the record holds the result');
  const replay = rebuild(record);
  assert.equal(replay.stopped, null);
  assert.equal(replay.steps.length, record.commands.length + 1);
  assert.deepEqual(replay.final!.state, game.state);
  assert.deepEqual(replay.steps.at(-1)!.snapshot.view, game.snapshot().view);
});

test('a move this version refuses stops the replay there and names the older version', () => {
  const record = saved();
  // The opening-hand decision again at move 11, long after the game began.
  const keep = record.commands.find((c) => c.type === 'keepHand' && c.seat === PLAYER_SEAT)!;
  record.commands.splice(10, 0, keep);
  const replay = rebuild(record);
  assert.equal(replay.steps.length, 11);
  assert.equal(
    replay.stopped,
    `This replay came from an older version of Sandpiece (development). This version refuses its move 11, so the replay stops at step 10.`,
  );
});

test('the newest 50 unstarred replays are kept, and starred ones beyond them', () => {
  const day = (n: number) => `2026-12-${String(n).padStart(2, '0')}T10:00:00.000Z`;
  // 55 games, one a day for 31 days then one an hour; the third oldest starred.
  const records = Array.from({ length: 55 }, (_, i) => ({
    ...saved(),
    id: `game-${i}`,
    startedAt: i < 31 ? day(i + 1) : `2027-01-01T${String(i - 31).padStart(2, '0')}:00:00.000Z`,
    starred: i === 2,
  }));
  const gone = overflow(records).map((r) => r.id);
  assert.equal(KEPT, 50);
  assert.deepEqual(gone.sort(), ['game-0', 'game-1', 'game-3', 'game-4']);
});

test('a file that is not a replay, or one from a newer format, is refused with a sentence', () => {
  assert.throws(() => parseRecord('{"hello": 1}'), /^Error: This file is not a Sandpiece replay\.$/);
  assert.throws(() => parseRecord('not json'), /^Error: This file is not a Sandpiece replay\.$/);
  assert.throws(
    () => parseRecord(JSON.stringify({ ...saved(), format: RECORD_FORMAT + 1 })),
    /^Error: This replay was saved by a newer version of Sandpiece; update Sandpiece to watch it\.$/,
  );
});

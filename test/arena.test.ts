// The bot arena, from the approved plan's puzzles-and-mods part: seeded
// games between two bots replay the same way, each pair of games swaps the
// bots' seats and decks, and a bot whose answer is not a legal move loses
// that game with the reason given.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playArenaGame, tally, type ArenaGame, type ArenaSetup } from '../src/arena/arena.ts';
import { arenaDecks } from '../src/arena/decks.ts';
import { defineBot, MOD_API_VERSION } from '../src/mods/api.ts';
import type { LoadedBot } from '../src/mods/loader.ts';
import random from '../mods/starter/bots/random.ts';
import attackFirst from '../mods/starter/bots/attack-first.ts';

const mod = { id: 'test', name: 'Test', version: '1.0.0', api: MOD_API_VERSION } as const;
const loaded = (bot: LoadedBot['bot']): LoadedBot => ({ key: `test/${bot.id}`, mod, file: `mods/test/bots/${bot.id}.ts`, bot });

const cheat = defineBot({
  id: 'cheat',
  name: 'Cheat',
  description: 'Answers with a move that is not on its list.',
  choose: () => 'win the game',
});

const decks = arenaDecks().filter((d) => d.key === 'ready/red-aggro' || d.key === 'ready/blue-control');
const setup = (a: string, b: string): ArenaSetup => ({
  a,
  b,
  games: 2,
  seed: 'arena-test',
  decks,
  bots: [loaded(random), loaded(attackFirst), loaded(cheat)],
});

const withoutTime = ({ ms: _ms, ...game }: ArenaGame) => game;

test('a seeded arena game between two bots replays the same way', () => {
  const s = setup('test/attack-first', 'test/random');
  const first = playArenaGame(s, 0);
  assert.ok(first.winner !== null && first.forfeit === null);
  assert.deepEqual(withoutTime(playArenaGame(s, 0)), withoutTime(first));
});

test('each pair of games swaps the bots\' seats and decks, and an illegal answer loses with its reason', () => {
  const s = setup('test/cheat', 'level/easy');
  const games = [playArenaGame(s, 0), playArenaGame(s, 1)];
  assert.deepEqual(games[0]!.seats, { south: 'test/cheat', north: 'level/easy' });
  assert.deepEqual(games[1]!.seats, { south: 'level/easy', north: 'test/cheat' });
  assert.deepEqual(games[1]!.decks, { south: games[0]!.decks.north, north: games[0]!.decks.south });
  for (const game of games) {
    assert.equal(game.winner, 'level/easy');
    assert.deepEqual(game.forfeit, { bot: 'test/cheat', reason: 'chose a move it may not make: not a legal move: win the game' });
  }
  const t = tally(games);
  assert.deepEqual([t.aWins, t.bWins, t.undecided], [0, 2, 0]);
});

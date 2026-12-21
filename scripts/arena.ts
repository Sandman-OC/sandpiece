// Seeded games between any two bots, the built-in levels or mods' bots,
// with their win rates. A bot is named by its key: easy, medium, hard or
// pro for a built-in level, or <mod id>/<bot id> for a mod's bot.
//
//   npm run arena -- --a starter/random --b easy --games 40
//   npm run arena -- --a medium --b easy --games 100 --seed tuesday
//   npm run arena -- --list                         every bot and deck
//
// Games come in pairs with the bots swapping seats and decks; --decks ready
// deals only TCG Engines' six ready-made decks, mods only the mods' decks,
// field every saved tournament list (npm run fetch:field) and gauntlet one
// list for each of the most played Leaders.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { levelEntrants, modEntrants, playArenaGame, tally, type ArenaDeck, type ArenaGame, type ArenaSetup } from '../src/arena/arena.ts';
import { arenaDecks, fieldDecks, gauntletDecks } from '../src/arena/decks.ts';
import { loadNodeMods } from '../src/mods/node.ts';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

/** A built-in level may be named without its level/ prefix. */
export function entrantKey(name: string): string {
  return ['easy', 'medium', 'hard', 'pro'].includes(name) ? `level/${name}` : name;
}

interface Options {
  a: string;
  b: string;
  games: number;
  seed: string;
  decks: string;
  root: string;
}

/** The arena setup the options name, with every mod loaded from root. */
export async function arenaSetup(options: Options): Promise<ArenaSetup> {
  const set = await loadNodeMods(options.root);
  const all = arenaDecks(set.decks);
  const choices: Record<string, () => ArenaDeck[]> = {
    all: () => all,
    ready: () => all.filter((d) => d.key.startsWith('ready/')),
    mods: () => all.filter((d) => !d.key.startsWith('ready/')),
    field: () => fieldDecks(),
    gauntlet: () => gauntletDecks(),
  };
  const choice = choices[options.decks];
  if (!choice) throw new Error(`--decks takes ${Object.keys(choices).join(', ')}.`);
  const decks = choice();
  return { a: entrantKey(options.a), b: entrantKey(options.b), games: options.games, seed: options.seed, decks, bots: set.bots };
}

/** Plays a whole match on worker threads, in game order. */
export async function runArena(options: Options, workers: number, onGame?: (game: ArenaGame) => void): Promise<ArenaGame[]> {
  const results: ArenaGame[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(workers, options.games)) }, () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: options });
      return new Promise<void>((resolve, reject) => {
        const feed = () => {
          if (next >= options.games) return void worker.terminate().then(() => resolve());
          worker.postMessage(next++);
        };
        worker.on('message', (message: ArenaGame | { error: string }) => {
          if ('error' in message) return reject(new Error(message.error));
          results.push(message);
          onGame?.(message);
          feed();
        });
        worker.on('error', reject);
        feed();
      });
    }),
  );
  return results.sort((x, y) => x.game - y.game);
}

const percent = (x: number) => `${(x * 100).toFixed(0)}%`;

async function main(): Promise<number> {
  const root = process.cwd();
  const set = await loadNodeMods(root);
  for (const p of set.problems) console.error(`${p.file}: ${p.message}`);
  const entrants = [...levelEntrants(), ...modEntrants(set.bots)];
  if (process.argv.includes('--list')) {
    console.log('Bots:');
    for (const e of entrants) console.log(`  ${e.key.replace(/^level\//, '').padEnd(28)} ${e.name} (${e.source}): ${e.description}`);
    console.log('Decks:');
    for (const d of [...arenaDecks(set.decks), ...gauntletDecks()]) console.log(`  ${d.key.padEnd(28)} ${d.name}`);
    console.log(`  and ${fieldDecks().length} tournament lists, field/<Leader>/<n> (--decks field).`);
    return 0;
  }
  const options: Options = {
    a: arg('a', 'medium'),
    b: arg('b', 'easy'),
    games: Number(arg('games', '20')),
    seed: arg('seed', 'sandpiece-arena'),
    decks: arg('decks', 'all'),
    root,
  };
  const setup = await arenaSetup(options);
  const name = (key: string) => entrants.find((e) => e.key === key)?.name ?? key;
  for (const key of [setup.a, setup.b]) if (!entrants.some((e) => e.key === key)) throw new Error(`There is no bot ${key}; npm run arena -- --list names them.`);
  if (!Number.isInteger(options.games) || options.games < 1) throw new Error('--games takes a whole number from 1.');
  const workers = Number(arg('workers', String(Math.max(1, Math.min(8, cpus().length - 2)))));
  console.log(`${name(setup.a)} against ${name(setup.b)}: ${options.games} games, seed ${options.seed}, ${setup.decks.length} decks.`);
  const games = await runArena(options, workers, (g) => {
    const won = g.winner ? `${name(g.winner)} won` : 'no winner';
    const why = g.forfeit ? ` (${name(g.forfeit.bot)} ${g.forfeit.reason})` : '';
    console.log(`  game ${g.game + 1}: ${g.decks.south} against ${g.decks.north}, ${won} on turn ${g.turns}${why}`);
  });
  const t = tally(games);
  console.log(`\n${name(setup.a)} ${t.aWins}, ${name(setup.b)} ${t.bWins}, no winner ${t.undecided}.`);
  console.log(`${name(setup.a)} wins ${percent(t.rate)} of decided games (95% interval ${percent(t.interval[0])} to ${percent(t.interval[1])}).`);
  if (t.forfeits.length > 0) console.log(`${t.forfeits.length} game(s) lost by an answer the bot may not give.`);
  return 0;
}

if (!isMainThread && import.meta.main) {
  const setup = await arenaSetup(workerData as Options);
  parentPort!.on('message', (game: number) => {
    try {
      parentPort!.postMessage(playArenaGame(setup, game));
    } catch (error) {
      parentPort!.postMessage({ error: String((error as Error)?.stack ?? error) });
    }
  });
} else if (import.meta.main) {
  process.exitCode = await main();
}

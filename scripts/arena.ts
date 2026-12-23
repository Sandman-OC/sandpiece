// Seeded games between any two bots, the built-in levels or mods' bots,
// with their win rates. A bot is named by its key: easy, medium, hard or
// pro for a built-in level, or <mod id>/<bot id> for a mod's bot.
//
//   npm run arena -- --a starter/random --b easy --games 40
//   npm run arena -- --a medium --b easy --games 100 --seed tuesday
//   npm run arena -- --list                         every bot and deck
//   npm run arena -- --roulette --decks gauntlet --level medium --games 112
//
// Games come in pairs with the bots swapping seats, decks and the first
// turn; --decks ready deals only TCG Engines' six ready-made decks, mods only
// the mods' decks, field every saved tournament list (npm run fetch:field)
// and gauntlet one list for each of the most played Leaders, types each
// Leader's deck types.
//
// --roulette tests decks rather than bots: one level (--level medium or
// hard) plays both seats, each game pair draws two different decks from the
// seed, and the games end in a grid of each deck's record against each
// other beside its two Leaders' real tournament record.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { levelEntrants, modEntrants, playArenaGame, tally, type ArenaDeck, type ArenaGame, type ArenaSetup } from '../src/arena/arena.ts';
import { arenaDecks, fieldDecks, gauntletDecks, typeDecks } from '../src/arena/decks.ts';
import { rouletteGrid, tournamentRecord, ROULETTE_LEVELS, type RouletteLevel } from '../src/arena/roulette.ts';
import { loadNodeMods } from '../src/mods/node.ts';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

/** A built-in level may be named without its level/ prefix. */
export function entrantKey(name: string): string {
  return ['easy', 'medium', 'hard', 'pro', 'pro-sampling'].includes(name) ? `level/${name}` : name;
}

interface Options {
  a: string;
  b: string;
  games: number;
  seed: string;
  decks: string;
  root: string;
  /** Set for a deck roulette, with the level that pilots both seats. */
  roulette?: RouletteLevel;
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
    types: () => typeDecks(),
  };
  const choice = choices[options.decks];
  if (!choice) throw new Error(`--decks takes ${Object.keys(choices).join(', ')}.`);
  const decks = choice();
  if (options.roulette) {
    const bot = `level/${options.roulette}`;
    return { a: bot, b: bot, games: options.games, seed: options.seed, decks, bots: [], roulette: true };
  }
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
    console.log(`  and ${fieldDecks().length} tournament lists, field/<Leader>/<n> (--decks field),`);
    console.log(`  and ${typeDecks().length} deck types, type/<Leader>/<n> (--decks types).`);
    return 0;
  }
  if (process.argv.includes('--roulette')) return roulette(root);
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

const pad = (text: string, n: number) => (text.length > n ? `${text.slice(0, n - 1)}…` : text.padEnd(n));

/** The deck roulette: one level pilots both seats, and the decks are ranked. */
async function roulette(root: string): Promise<number> {
  const level = arg('level', 'medium') as RouletteLevel;
  if (!ROULETTE_LEVELS.includes(level)) throw new Error(`--level takes ${ROULETTE_LEVELS.join(' or ')}; pro takes hours a game.`);
  const options: Options = { a: '', b: '', games: Number(arg('games', '56')), seed: arg('seed', 'sandpiece-roulette'), decks: arg('decks', 'gauntlet'), root, roulette: level };
  if (!Number.isInteger(options.games) || options.games < 2) throw new Error('--games takes a whole number from 2.');
  const setup = await arenaSetup(options);
  if (setup.decks.length < 2) throw new Error('The roulette needs at least two decks.');
  const workers = Number(arg('workers', String(Math.max(1, cpus().length - 1))));
  console.log(`Deck roulette, ${level} in both seats: ${options.games} games, seed ${options.seed}, ${setup.decks.length} decks, ${workers} workers.`);
  const games = await runArena(options, workers, (g) => {
    const won = g.winnerSeat ? `${g.decks[g.winnerSeat]} won` : 'no winner';
    console.log(`  game ${g.game + 1}: ${g.decks.south} first against ${g.decks.north}, ${won} on turn ${g.turns}`);
  });
  const grid = rouletteGrid(games, setup.decks);
  console.log('\nRanking (bot results: how the decks do with a bot piloting them):');
  grid.ranking.forEach((s, i) => {
    const rate = s.wins + s.losses ? `${percent(s.rate)} (95% interval ${percent(s.interval[0])} to ${percent(s.interval[1])})` : 'no decided game';
    console.log(`  ${String(i + 1).padStart(2)}. ${pad(s.name, 56)} ${s.wins}-${s.losses}  ${rate}`);
  });
  console.log(`\nEach deck against each other: wins-losses and rate for the row deck; "real" is the two Leaders' tournament record.`);
  for (const [i, row] of grid.ranking.entries()) {
    for (const [j, column] of grid.ranking.entries()) {
      if (i === j) continue;
      const cell = grid.cells[row.key]![column.key]!;
      if (cell.wins + cell.losses + cell.undecided === 0) continue;
      const real = tournamentRecord(row.leader, column.leader);
      const realText = real && real.wins + real.losses ? `, real ${percent(real.rate)} of ${real.wins + real.losses}` : '';
      const rate = cell.wins + cell.losses ? `${percent(cell.rate)} (${percent(cell.interval[0])} to ${percent(cell.interval[1])})` : 'no decided game';
      console.log(`  ${String(i + 1).padStart(2)} v ${String(j + 1).padStart(2)}: ${cell.wins}-${cell.losses} ${rate}${realText}`);
    }
  }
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

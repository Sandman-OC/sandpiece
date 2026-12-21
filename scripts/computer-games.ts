// Plays seeded computer-against-computer games through Sandpiece's engine
// adapter, every Leader taking part, and fails unless every game reaches a
// rules finish with no illegal move.
//
//   npm run test:games                       500 games on 6 worker threads
//   npm run test:games -- --games 40 --workers 4 --out results.json
//
// The same arguments always play the same games: game i's Leaders, decks,
// shuffles and every choice come from its seed.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { createMatch } from '../src/engine/adapter.ts';
import { buildDeck, leaders } from '../src/engine/decks.ts';
import { playOut, type PlayoutProblem } from '../src/engine/playout.ts';

export interface GameResult {
  game: number;
  south: string;
  north: string;
  finished: boolean;
  winner: string | null;
  finishReason: string | null;
  turns: number;
  moves: number;
  judgePrompts: number;
  problems: PlayoutProblem[];
  ms: number;
}

// A game that has not finished in this many moves is stuck in a loop; the
// longest seeded games seen while building this ran under 600.
export const MAX_MOVES = 3000;

/** Game i's two Leaders: every Leader leads a game before any leads twice. */
export function pairing(game: number, leaderIds: readonly string[]): [string, string] {
  const n = leaderIds.length;
  const south = leaderIds[game % n]!;
  // 37 shares no factor with 144, so north walks every Leader too, offset from south.
  const north = leaderIds[(game * 37 + 11) % n]!;
  return [south, north];
}

export function playGame(game: number, seedBase: string): GameResult {
  const ids = leaders().map((l) => l.id);
  const [south, north] = pairing(game, ids);
  const seed = `${seedBase}:${game}`;
  const started = performance.now();
  const match = createMatch({
    seed,
    players: { south: buildDeck(south, seed), north: buildDeck(north, seed) },
  });
  const result = playOut(match, { seed, maxMoves: MAX_MOVES });
  const state = result.match.state;
  return {
    game,
    south,
    north,
    finished: state.status === 'finished',
    winner: state.winner,
    finishReason: state.finishReason,
    turns: state.turnNumber,
    moves: result.moves,
    judgePrompts: result.judgePrompts,
    problems: result.problems,
    ms: Math.round(performance.now() - started),
  };
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

async function main(): Promise<number> {
  const games = Number(arg('games', '500'));
  const workers = Math.min(Number(arg('workers', String(Math.min(6, cpus().length)))), games);
  const seedBase = arg('seed', 'sandpiece');
  const out = arg('out', '');
  const results: GameResult[] = [];
  const started = Date.now();
  let next = 0;
  await Promise.all(
    Array.from({ length: workers }, () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { seedBase } });
      return new Promise<void>((resolve, reject) => {
        const feed = () => {
          if (next >= games) {
            void worker.terminate().then(() => resolve());
            return;
          }
          worker.postMessage(next++);
        };
        worker.on('message', (r: GameResult) => {
          results.push(r);
          if (results.length % 25 === 0) console.log(`${results.length}/${games} games played`);
          feed();
        });
        worker.on('error', reject);
        feed();
      });
    }),
  );
  results.sort((a, b) => a.game - b.game);
  const unfinished = results.filter((r) => !r.finished);
  const illegal = results.reduce((n, r) => n + r.problems.filter((p) => p.kind === 'illegal-move').length, 0);
  const otherProblems = results.flatMap((r) => r.problems.filter((p) => p.kind !== 'illegal-move'));
  const ids = leaders().map((l) => l.id);
  const leading = new Set(results.flatMap((r) => [r.south, r.north]));
  const summary = {
    games: results.length,
    finished: results.length - unfinished.length,
    illegalMoves: illegal,
    otherProblems: otherProblems.length,
    leadersPlayed: leading.size,
    leadersInPool: ids.length,
    averageTurns: +(results.reduce((n, r) => n + r.turns, 0) / results.length).toFixed(1),
    averageMoves: Math.round(results.reduce((n, r) => n + r.moves, 0) / results.length),
    judgePrompts: results.reduce((n, r) => n + r.judgePrompts, 0),
    finishReasons: Object.fromEntries(
      [...new Set(results.map((r) => r.finishReason ?? 'none'))].map((k) => [
        k,
        results.filter((r) => (r.finishReason ?? 'none') === k).length,
      ]),
    ),
    seconds: Math.round((Date.now() - started) / 1000),
  };
  console.log(JSON.stringify(summary, null, 2));
  for (const r of unfinished.slice(0, 20)) {
    console.log(`game ${r.game} (${r.south} v ${r.north}) did not finish: ${JSON.stringify(r.problems)}`);
  }
  if (out) writeFileSync(out, JSON.stringify({ summary, results }, null, 1));
  return unfinished.length === 0 && illegal === 0 && otherProblems.length === 0 && leading.size === ids.length
    ? 0
    : 1;
}

// Another script's worker threads import this one too; only a worker started
// on this file answers its messages.
if (!isMainThread && import.meta.main) {
  const { seedBase } = workerData as { seedBase: string };
  parentPort!.on('message', (game: number) => parentPort!.postMessage(playGame(game, seedBase)));
} else if (import.meta.main) {
  process.exitCode = await main();
}

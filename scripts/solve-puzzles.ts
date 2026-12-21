// Proves every lethal puzzle in mods/ wins this turn against the defender's
// best answers, and counts its winning lines. Fails if a puzzle has no win,
// if the solver gives up, or if a mod has a problem.
//
//   npm run solve:puzzles                                  every puzzle
//   npm run solve:puzzles -- --puzzles starter/swords-drawn  some of them
//   npm run solve:puzzles -- --workers 2 --max 400000
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { loadNodeMods } from '../src/mods/node.ts';
import { PLAYER, puzzleMatch } from '../src/puzzles/position.ts';
import { DEFAULT_MAX_POSITIONS, prove } from '../src/puzzles/solver.ts';
import { describeLine } from '../src/puzzles/describe.ts';

export interface PuzzleResult {
  key: string;
  file: string;
  win: boolean;
  lines: number;
  positions: number;
  ms: number;
  line: string[];
  error: string | null;
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

export async function solvePuzzle(key: string, maxPositions: number): Promise<PuzzleResult> {
  const set = await loadNodeMods();
  const loaded = set.puzzles.find((p) => p.key === key);
  if (!loaded) throw new Error(`No puzzle ${key}.`);
  const start = puzzleMatch(loaded.puzzle);
  try {
    const proof = prove(start, PLAYER, { maxPositions });
    return {
      key,
      file: loaded.file,
      win: proof.win,
      lines: proof.lines,
      positions: proof.positions,
      ms: proof.ms,
      line: describeLine(proof.line ?? []).map((step) => (step.yours ? step.text : `(${step.text})`)),
      error: null,
    };
  } catch (error) {
    return { key, file: loaded.file, win: false, lines: 0, positions: 0, ms: 0, line: [], error: (error as Error).message };
  }
}

async function main(): Promise<number> {
  const set = await loadNodeMods();
  for (const p of set.problems) console.error(`${p.file}: ${p.message}`);
  const wanted = arg('puzzles', '');
  const keys = set.puzzles.map((p) => p.key).filter((k) => !wanted || wanted.split(',').includes(k));
  if (wanted && keys.length === 0) throw new Error(`No puzzle matches ${wanted}.`);
  const maxPositions = Number(arg('max', String(DEFAULT_MAX_POSITIONS)));
  const workers = Math.max(1, Math.min(Number(arg('workers', String(Math.max(1, cpus().length - 2)))), keys.length));
  const results: PuzzleResult[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: workers }, () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { maxPositions } });
      return new Promise<void>((resolve, reject) => {
        const feed = () => {
          if (next >= keys.length) return void worker.terminate().then(() => resolve());
          worker.postMessage(keys[next++]);
        };
        worker.on('message', (r: PuzzleResult) => {
          results.push(r);
          const verdict = r.error ? `stopped: ${r.error}` : r.win ? `wins, ${r.lines} line${r.lines === 1 ? '' : 's'}` : 'NO WIN';
          console.log(`${r.key}: ${verdict} (${r.positions} positions, ${(r.ms / 1000).toFixed(1)} s)`);
          for (const step of r.line) console.log(`    ${step}`);
          feed();
        });
        worker.on('error', reject);
        feed();
      });
    }),
  );
  const failed = results.filter((r) => !r.win);
  console.log(`\n${results.length - failed.length} of ${results.length} puzzles proven to win this turn.`);
  return failed.length === 0 && set.problems.length === 0 ? 0 : 1;
}

if (!isMainThread && import.meta.main) {
  const { maxPositions } = workerData as { maxPositions: number };
  parentPort!.on('message', (key: string) => {
    void solvePuzzle(key, maxPositions).then((r) => parentPort!.postMessage(r));
  });
} else if (import.meta.main) {
  process.exitCode = await main();
}

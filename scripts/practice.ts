// Checks the practice ladder's rungs (practice/README.md) against the work in
// mods/practice/, and fails while any rung checked is not yet passed.
//
//   npm run practice              every rung, in order
//   npm run practice -- 3         one rung
//   npm run practice -- 1 2       some rungs
//   npm run practice -- --answers the worked answers in test/practice-solutions,
//                                 which every rung must pass
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { Ladder, type Rung } from '../practice/ladder.ts';
import { rung as rung1 } from '../practice/1-lethal-puzzle/check.ts';
import { rung as rung2 } from '../practice/2-one-answer-puzzle/check.ts';
import { rung as rung3 } from '../practice/3-attack-bot/check.ts';
import { rung as rung4 } from '../practice/4-scoring-bot/check.ts';
import { rung as rung5 } from '../practice/5-lethal-bot/check.ts';
import { rung as rung6 } from '../practice/6-fair-search-bot/check.ts';

export const RUNGS: readonly Rung[] = [rung1, rung2, rung3, rung4, rung5, rung6];

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

async function main(): Promise<number> {
  // Rung numbers are the arguments that are not an option or an option's value.
  const args = process.argv.slice(2);
  const picked = args.filter((a, i) => /^[1-6]$/.test(a) && !args[i - 1]?.startsWith('--')).map(Number);
  const rungs = picked.length ? RUNGS.filter((r) => picked.includes(r.number)) : RUNGS;
  const workers = Number(arg('workers', String(Math.max(1, Math.min(8, cpus().length - 2)))));
  const answers = process.argv.includes('--answers') ? answersRoot() : null;
  try {
    return await checkRungs(rungs, answers ?? arg('root', process.cwd()), workers);
  } finally {
    if (answers) rmSync(answers, { recursive: true, force: true });
  }
}

/** A folder holding the starter mod beside the worked answers' practice mod, as a learner's copy would. */
export function answersRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'sandpiece-practice-'));
  cpSync(join(process.cwd(), 'mods', 'starter'), join(root, 'mods', 'starter'), { recursive: true });
  cpSync(join(process.cwd(), 'test', 'practice-solutions', 'mods', 'practice'), join(root, 'mods', 'practice'), { recursive: true });
  return root;
}

async function checkRungs(rungs: readonly Rung[], root: string, workers: number): Promise<number> {
  const ladder = await Ladder.load(root, workers);
  let passed = 0;
  for (const rung of rungs) {
    const started = performance.now();
    const result = await rung.check(ladder);
    const seconds = ((performance.now() - started) / 1000).toFixed(0);
    console.log(`${result.passed ? 'PASS' : 'NOT YET'}  ${rung.number}. ${rung.title} (${seconds} s)  practice/${rung.folder}/TASK.md`);
    for (const note of result.notes) console.log(`        ${note}`);
    if (result.passed) passed++;
  }
  console.log(`\n${passed} of ${rungs.length} rung${rungs.length === 1 ? '' : 's'} passed.`);
  return passed === rungs.length ? 0 : 1;
}

if (import.meta.main) process.exitCode = await main();

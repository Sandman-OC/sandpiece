// Type-checks Sandpiece's own files. TypeScript checks every file a program
// imports, and TCG Engines' sources do not pass this project's stricter flags
// (noUncheckedIndexedAccess); those reports are the engine's, not ours, so
// they are counted but do not fail the check.
import { spawnSync } from 'node:child_process';

const tsc = spawnSync(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit', '--pretty', 'false'], {
  encoding: 'utf8',
  maxBuffer: 1 << 28,
});
const lines = `${tsc.stdout}${tsc.stderr}`.split(/\r?\n/).filter(Boolean);
// A diagnostic starts "path(line,col): error"; continuation lines are indented.
const ours = [];
let vendor = 0;
let current = null;
for (const line of lines) {
  if (/^\S.*\(\d+,\d+\): error /.test(line)) {
    current = line.startsWith('vendor/') ? 'vendor' : 'ours';
    if (current === 'vendor') vendor++;
  }
  if (current !== 'vendor') ours.push(line);
}
if (vendor > 0) console.log(`typecheck: ${vendor} report(s) in vendor/tcg-engines left to the engine.`);
if (ours.length > 0) {
  console.error(ours.join('\n'));
  process.exit(1);
}
console.log('typecheck: no errors in Sandpiece files.');

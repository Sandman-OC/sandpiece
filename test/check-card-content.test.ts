// The approved plan's card text rule: no card text, card images or copied card
// data is committed to Sandpiece's own files, and a check stops any that is.
// Each case stages files in a scratch repository and runs the real pre-commit
// check against them, with card text taken from the pinned engine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cards } from '../src/catalog/pool.ts';
import type { OfficialCards } from '../src/sets/official-cards.ts';

const script = fileURLToPath(new URL('../scripts/check-card-content.ts', import.meta.url));
const resolver = new URL('../scripts/tcg-resolve.mjs', import.meta.url).href;

// The first bytes of every PNG file: its signature and header chunk.
const PNG_BYTES = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489', 'hex');

const characters = cards.filter((c) => c.cardType === 'character');

function checkStaged(files: Record<string, string | Buffer>) {
  const dir = mkdtempSync(join(tmpdir(), 'sandpiece-check-'));
  try {
    execFileSync('git', ['init', '-q'], { cwd: dir });
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), content);
    }
    execFileSync('git', ['-c', 'core.autocrlf=false', 'add', '.'], { cwd: dir });
    const run = spawnSync(process.execPath, ['--import', resolver, script, '--staged'], { cwd: dir, encoding: 'utf8' });
    return { status: run.status, output: run.stdout + run.stderr };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('a staged file quoting one sentence of a card effect is refused', () => {
  const effect = (cards.find((c) => c.id === 'EB01-003') as { effect?: string } | undefined)?.effect ?? '';
  assert.ok(effect.includes('[When Attacking] '), 'EB01-003 has a When Attacking effect');
  const sentence = effect.split('[When Attacking] ')[1]!;
  const result = checkStaged({ 'src/puzzle.ts': `// ${sentence}\nexport const power = 2000;\n` });
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /src\/puzzle\.ts: card text/);
});

test('a staged file quoting a card newer than the engine pin is refused, from the official text', () => {
  // The engine holds no text for ST-38; the check reads it from the official
  // card list saved by npm run fetch:official.
  const official = JSON.parse(readFileSync(new URL('../.cache/official-cards.json', import.meta.url), 'utf8')) as OfficialCards;
  const effect = Object.values(official.series).flat().find((c) => c.id === 'ST38-001')!.effect!;
  const sentence = effect.split('\n')[1]!.replace(/^\[Activate: Main\] \[Once Per Turn\] /, '');
  const result = checkStaged({ 'src/puzzle.ts': `// ${sentence}\nexport const power = 2000;\n` });
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /src\/puzzle\.ts: card text/);
});

test('a staged image is refused, by its name or by its bytes', () => {
  const byName = checkStaged({ 'public/OP01-001.png': PNG_BYTES });
  assert.equal(byName.status, 1, byName.output);
  assert.match(byName.output, /public\/OP01-001\.png: an image/);
  const byBytes = checkStaged({ 'notes/art.txt': PNG_BYTES });
  assert.equal(byBytes.status, 1, byBytes.output);
  assert.match(byBytes.output, /notes\/art\.txt: an image/);
});

test('a staged list of 100 different cards is refused', () => {
  const ids = characters.slice(0, 100).map((c) => c.id);
  const result = checkStaged({ 'data/cards.json': JSON.stringify(ids) });
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /data\/cards\.json: a card list: it names 100 different cards/);
});

test('a staged deck naming its cards by id, with no card text, is let through', () => {
  const deck = { leader: 'OP01-001', main: Array.from({ length: 50 }, (_, i) => characters[i % 12]!.id) };
  const result = checkStaged({ 'decks/red.json': JSON.stringify(deck) });
  assert.equal(result.status, 0, result.output);
});

test('an image listed in .card-content-allow is let through', () => {
  const result = checkStaged({ 'public/icon.png': PNG_BYTES, '.card-content-allow': '# drawn for Sandpiece\npublic/icon.png\n' });
  assert.equal(result.status, 0, result.output);
});

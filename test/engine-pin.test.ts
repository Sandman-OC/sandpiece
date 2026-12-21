// The approved plan builds on TCG Engines' One Piece engine pinned at the
// commit that was read and run while planning; these figures are that
// reading's card counts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { engineCards as cards, countByType } from '../src/catalog/pool.ts';

test('the submodule is pinned at the planned TCG Engines commit', () => {
  const entry = execFileSync('git', ['ls-files', '--stage', 'vendor/tcg-engines']).toString();
  assert.match(entry, /^160000 6de59de1c203827edc1bc6faa1bc6184cd126a5f /);
});

test('the pinned engine loads the whole card pool', () => {
  assert.equal(cards.length, 2819);
  assert.deepEqual(countByType(cards), { don: 1, leader: 144, character: 2215, event: 410, stage: 49 });
});

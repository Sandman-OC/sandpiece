// The practice ladder's puzzle rungs, from the approved plan's
// puzzles-and-mods part: each passes the worked answer and fails work that
// misses its goal. The bot rungs play minutes of games and are run against
// the worked answers by npm run test:practice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Ladder } from '../practice/ladder.ts';
import { rung as rung1 } from '../practice/1-lethal-puzzle/check.ts';
import { rung as rung2 } from '../practice/2-one-answer-puzzle/check.ts';

const ANSWERS = join('test', 'practice-solutions', 'mods', 'practice');

async function withPractice(change: (folder: string) => void, run: (ladder: Ladder) => Promise<void>) {
  const root = mkdtempSync(join(tmpdir(), 'sandpiece-practice-test-'));
  try {
    cpSync(ANSWERS, join(root, 'mods', 'practice'), { recursive: true });
    change(join(root, 'mods', 'practice'));
    await run(await Ladder.load(root, 1));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('the puzzle rungs pass the worked answers', async () => {
  await withPractice(
    () => {},
    async (ladder) => {
      assert.deepEqual(await rung1.check(ladder), {
        passed: true,
        notes: ['mods/practice/puzzles/my-lethal.ts: winnable this turn, and the opponent answers 1 time on the way.'],
      });
      assert.deepEqual(await rung2.check(ladder), { passed: true, notes: ['mods/practice/puzzles/one-answer.ts: exactly one winning line.'] });
    },
  );
});

test('the one-answer rung fails a puzzle with two winning lines', async () => {
  // Two attackers into an empty board at 0 Life: either attack wins alone.
  const twoWays = `import { defineLethalPuzzle } from '@sandpiece/mod-api';
export default defineLethalPuzzle({
  id: 'one-answer', title: 'Two ways', summary: 'Either attack wins.', difficulty: 1,
  turn: { number: 3, youWentFirst: true }, goal: 'win-this-turn',
  you: { leader: 'ST01-001', characters: ['ST01-008'], life: 4, don: { active: 0 } },
  opponent: { leader: 'ST02-001', life: 0, don: { active: 0 } },
  showOpponentHand: true, hint: 'Attack.',
});
`;
  await withPractice(
    (folder) => writeFileSync(join(folder, 'puzzles', 'one-answer.ts'), twoWays),
    async (ladder) => {
      const result = await rung2.check(ladder);
      assert.equal(result.passed, false);
      assert.match(result.notes[0]!, /more than one winning line/);
    },
  );
});

test('the lethal rung fails a puzzle that cannot be won, naming its file', async () => {
  await withPractice(
    (folder) => {
      // The opponent's Life goes from 1 to 6: three attackers cannot get through.
      const file = join(folder, 'puzzles', 'my-lethal.ts');
      writeFileSync(file, readFileSync(file, 'utf8').replace('life: 1,', 'life: 6,'));
    },
    async (ladder) => {
      const result = await rung1.check(ladder);
      assert.deepEqual(result, {
        passed: false,
        notes: ["mods/practice/puzzles/my-lethal.ts: the solver found no way to win this turn against the opponent's best answers."],
      });
    },
  );
});

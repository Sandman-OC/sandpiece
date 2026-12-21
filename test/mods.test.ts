// The mod loader, from the approved plan's puzzles-and-mods part: a new mod
// folder adds a puzzle and a bot with no other file changed; a mistake in a
// mod is reported in readable words naming the file, and the rest still
// loads; and the starter mod ships ten puzzles built from real cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadNodeMods } from '../src/mods/node.ts';

const PUZZLE = `import { defineLethalPuzzle } from '@sandpiece/mod-api';
export default defineLethalPuzzle({
  id: 'first-hit',
  title: 'First hit',
  summary: 'One attack for the game.',
  difficulty: 1,
  turn: { number: 3, youWentFirst: true },
  goal: 'win-this-turn',
  you: { leader: 'ST01-001', life: 4, don: { active: 3 } },
  opponent: { leader: 'ST02-001', life: 0, don: { active: 0 } },
  showOpponentHand: true,
  hint: 'Attack the Leader.',
});
`;

const BOT = `import { defineBot } from '@sandpiece/mod-api';
export default defineBot({
  id: 'first-move',
  name: 'First move',
  description: 'Plays the first move it is offered.',
  choose: ({ moves }) => moves[0],
});
`;

function modFolder(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'sandpiece-mods-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const manifest = (id: string) => JSON.stringify({ id, name: 'Test mod', version: '1.0.0', api: 1 });

test('a new mod folder adds its puzzle and bot with no other file changed', async () => {
  const root = modFolder({
    'mods/new-mod/mod.json': manifest('new-mod'),
    'mods/new-mod/puzzles/first-hit.ts': PUZZLE,
    'mods/new-mod/bots/first-move.ts': BOT,
  });
  try {
    const set = await loadNodeMods(root);
    assert.deepEqual(set.problems, []);
    assert.deepEqual(set.puzzles.map((p) => [p.key, p.file]), [['new-mod/first-hit', 'mods/new-mod/puzzles/first-hit.ts']]);
    assert.deepEqual(set.bots.map((b) => [b.key, b.file]), [['new-mod/first-move', 'mods/new-mod/bots/first-move.ts']]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('each mistake is reported in words naming its file, and the rest of the mod still loads', async () => {
  const root = modFolder({
    // The folder's name and the id disagree.
    'mods/wrong-id/mod.json': manifest('wrongid'),
    'mods/good/mod.json': manifest('good'),
    'mods/good/puzzles/first-hit.ts': PUZZLE,
    // A Leader where a Character goes.
    'mods/good/puzzles/leader-on-field.ts': PUZZLE.replace("id: 'first-hit'", "id: 'leader-on-field'").replace(
      "you: { leader: 'ST01-001',",
      "you: { leader: 'ST01-001', characters: ['ST02-001'],",
    ),
    // Turn 4 belongs to the player who went second.
    'mods/good/puzzles/wrong-turn.ts': PUZZLE.replace("id: 'first-hit'", "id: 'wrong-turn'").replace('number: 3,', 'number: 4,'),
    'mods/good/bots/no-choose.ts': BOT.replace("choose: ({ moves }) => moves[0],", ''),
    'mods/good/decks/short.txt': '# Short\n1xST01-001\n4xST01-004\n',
  });
  try {
    const set = await loadNodeMods(root);
    assert.deepEqual(set.puzzles.map((p) => p.key), ['good/first-hit']);
    assert.deepEqual(set.bots, []);
    assert.deepEqual(set.decks, []);
    const byFile = Object.fromEntries(set.problems.map((p) => [p.file, p.message]));
    assert.deepEqual(Object.keys(byFile).sort(), [
      'mods/good/bots/no-choose.ts',
      'mods/good/decks/short.txt',
      'mods/good/puzzles/leader-on-field.ts',
      'mods/good/puzzles/wrong-turn.ts',
      'mods/wrong-id/mod.json',
    ]);
    assert.equal(byFile['mods/wrong-id/mod.json'], '"id" is "wrongid", but the folder is mods/wrong-id; the two must match.');
    assert.equal(byFile['mods/good/puzzles/leader-on-field.ts'], 'you.characters[0]: ST02-001 is a leader, not a character.');
    assert.equal(byFile['mods/good/puzzles/wrong-turn.ts'], 'On turn 4 it is the turn of the player who went second; set youWentFirst to false.');
    assert.equal(byFile['mods/good/bots/no-choose.ts'], '"choose" must be a function: choose(context) returns one of context.moves.');
    assert.equal(byFile['mods/good/decks/short.txt'], 'The deck has 4 cards besides the Leader; add 46.');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the starter mod ships ten puzzles, a bot to copy and a deck, with no problems', async () => {
  const set = await loadNodeMods();
  assert.deepEqual(set.problems, []);
  assert.equal(set.puzzles.filter((p) => p.mod.id === 'starter').length, 10);
  assert.ok(set.bots.some((b) => b.key === 'starter/random'));
  assert.ok(set.decks.some((d) => d.key === 'starter/straw-hat-rush' && d.main.length === 50));
});

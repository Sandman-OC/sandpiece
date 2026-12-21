// Loads every mod folder under mods/ the way the site does and lists what
// each holds. Every problem names its file; any problem fails the check.
//
//   npm run mods
import { loadNodeMods } from '../src/mods/node.ts';

const set = await loadNodeMods();
for (const mod of set.mods) {
  const puzzles = set.puzzles.filter((p) => p.mod.id === mod.id);
  const bots = set.bots.filter((b) => b.mod.id === mod.id);
  const decks = set.decks.filter((d) => d.mod.id === mod.id);
  console.log(`${mod.id} ${mod.version}: ${mod.name}`);
  for (const p of puzzles) console.log(`  puzzle ${p.key}: ${p.puzzle.title}`);
  for (const b of bots) console.log(`  bot    ${b.key}: ${b.bot.name}`);
  for (const d of decks) console.log(`  deck   ${d.key}: ${d.name}`);
}
if (set.problems.length > 0) {
  console.error(`\n${set.problems.length} problem${set.problems.length === 1 ? '' : 's'}:`);
  for (const p of set.problems) console.error(`  ${p.file}: ${p.message}`);
  process.exit(1);
}
console.log(`\n${set.mods.length} mods, ${set.puzzles.length} puzzles, ${set.bots.length} bots, ${set.decks.length} decks, no problems.`);

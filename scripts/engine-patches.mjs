// Fixes Sandpiece makes to TCG Engines' source as each file is read, for
// engine defects that freeze or badly slow a game and have no fix upstream
// yet. The pinned submodule itself is never changed: Node (tcg-resolve.mjs)
// and Vite (vite.config.ts, for the page and its workers) apply this one
// list, so the tests, the scripts, the dev server and the build run the same
// engine.
//
// Each patch replaces one exact passage, which must appear exactly once in
// its file. When the pin moves and a passage changes, reading that file
// throws, naming the patch, so the patch is checked against the new source
// and dropped once the engine has fixed the defect itself. A replacement
// keeps the passage's line count, so stack traces and source maps still
// point at the engine's own lines.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const submodules = fileURLToPath(new URL('../vendor/tcg-engines/submodules/', import.meta.url));

// A permanent modifier aimed at its own card, such as OP16-005 Thatch's
// lower cost while in hand, only ever changes that card: the engine's
// candidates for a self target are the source card alone. But the engine
// reads the effect's conditions while working out every other card's cost
// or power too. When a cost modifier's conditions read power (Thatch: a
// Character with 8000 power or more) and a power modifier's conditions read
// cost (OP17-082 Sanji: a Character with cost 12 or more), each lookup
// starts the other again for every card on the field, with no memo, so the
// work grows with every order of the Characters. Playing Thatch beside
// Sanji took 9 seconds with two Characters a side, and with four a side it
// ran for minutes without returning. These two patches skip a self-aimed
// modifier before its conditions are read whenever the card asked about is
// not its source. The result is the same, since reading a condition
// changes nothing.
const enginePatches = [
  {
    name: 'continuous cost reads a self-aimed modifier only for its own card',
    file: 'one-piece/packages/engine/src/effects/permanent.ts',
    find: `        (!inHand || action.target.self) &&
        (action.target.count.amount === "all" || action.target.self)
          ? [{ source, effect, action, value: 0 }]`,
    replace: `        (!inHand || action.target.self) &&
        (action.target.count.amount === "all" || action.target.self) && (!action.target.self || source.instanceId === targetInstanceId)
          ? [{ source, effect, action, value: 0 }]`,
  },
  {
    name: 'permanent modifier totals read a self-aimed modifier only for its own card',
    file: 'one-piece/packages/engine/src/effects/permanent.ts',
    find: `        const relevantActions = effect.actions.filter((action) =>
          actionIsDynamicModifier(action, type),
        );`,
    replace: `        const relevantActions = effect.actions.filter((action) =>
          actionIsDynamicModifier(action, type) && (!action.target.self || source.instanceId === targetInstanceId),
        );`,
  },
  // Every read of a settled cost or power checks the settlement against a
  // fingerprint of the game, a JSON copy of its cards, players and
  // modifiers. While the engine works out each card's base power for one
  // settling pass, it reads every card's settled values, and each read
  // copied the whole game again: one card read cost one serialisation, which
  // took most of a bot search's time in positions with many cards. That
  // evaluation only reads the game (writes go to capability and event
  // records the fingerprint leaves out), so these two patches keep each
  // state's fingerprint for the length of that evaluation and drop it after.
  {
    name: 'continuous cost fingerprint is kept while one settling pass reads base powers',
    file: 'one-piece/packages/engine/src/engine/continuous-cost.ts',
    find: `const immutableInputs = new WeakMap<MatchState, string>();
export function continuousCostFingerprint(state: MatchState): string {`,
    replace: `const immutableInputs = new WeakMap<MatchState, string>(); let settlingFingerprints: Map<MatchState, string> | undefined;
export function continuousCostFingerprint(state: MatchState): string { if (!settlingFingerprints) return freshContinuousCostFingerprint(state); let kept = settlingFingerprints.get(state); if (kept === undefined) settlingFingerprints.set(state, (kept = freshContinuousCostFingerprint(state))); return kept; } function freshContinuousCostFingerprint(state: MatchState): string {`,
  },
  {
    name: 'base powers for one settling pass are read with the fingerprint kept',
    file: 'one-piece/packages/engine/src/engine/continuous-cost.ts',
    find: `      fixedBases = withEvaluatingNumericValues(state, { costs: values(node), powers: result }, () =>
        Object.fromEntries(
          Object.keys(result).map((id) => [id, getSetBasePower(state, id) ?? printedPowers[id]!]),
        ),
      );`,
    replace: `      const outerSettling = settlingFingerprints; settlingFingerprints ??= new Map(); try { fixedBases = withEvaluatingNumericValues(state, { costs: values(node), powers: result }, () =>
        Object.fromEntries(
          Object.keys(result).map((id) => [id, getSetBasePower(state, id) ?? printedPowers[id]!]),
        ),
      ); } finally { settlingFingerprints = outerSettling; }`,
  },
];

const pathKey = (path) => {
  const absolute = resolve(path).replace(/\\/g, '/');
  return process.platform === 'win32' ? absolute.toLowerCase() : absolute;
};

const patchesByFile = new Map();
for (const patch of enginePatches) {
  const key = pathKey(submodules + patch.file);
  patchesByFile.set(key, [...(patchesByFile.get(key) ?? []), patch]);
}

/** Whether a file path (not a URL) is an engine file that has patches. */
export function isPatchedEngineFile(path) {
  return patchesByFile.has(pathKey(path));
}

/** The file's source with its patches applied. */
export function patchEngineSource(path, source) {
  const patches = patchesByFile.get(pathKey(path));
  if (!patches) return source;
  // A Windows checkout gives the engine's files CRLF line ends; the passages
  // above are written with LF.
  let text = source.replace(/\r\n/g, '\n');
  for (const patch of patches) {
    const found = text.split(patch.find).length - 1;
    if (found !== 1) {
      throw new Error(
        `Engine patch "${patch.name}" needs its passage exactly once in ${patch.file} and found it ${found} times. ` +
          'Check the patch against the pinned engine in scripts/engine-patches.mjs.',
      );
    }
    text = text.replace(patch.find, () => patch.replace);
  }
  return text;
}

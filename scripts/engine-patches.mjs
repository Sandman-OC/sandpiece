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
  // A command runs on an Immer draft, and every settled cost or power the
  // engine reads works out the fingerprint again: one attack on a board of
  // cost-changing cards worked it out about 400 times. Each walked the whole
  // game through Immer's proxies, about 1.6 ms, where JSON of a plain copy
  // takes a few hundredths of one. These patches work out the fingerprint,
  // and list the cards that set costs, from plain copies instead
  // (src/engine/engine-fixes.ts). A copy's unwritten parts are the frozen
  // objects the command started from, so their text is kept and reused and
  // only written cards are written out again. The text is the engine's own,
  // since saved games hold it, and a command's writes always show in it:
  // the copy is taken at every read, never kept for the command.
  {
    name: 'continuous cost fingerprint imports Immer draft helpers',
    file: 'one-piece/packages/engine/src/engine/continuous-cost.ts',
    find: `import { orderedPowerDependencies, numericTargetScope } from "./continuous-numeric-dependencies.ts";`,
    replace: `import { orderedPowerDependencies, numericTargetScope } from "./continuous-numeric-dependencies.ts"; import { fingerprintJson, plainInputs } from "@sandpiece/engine-fixes";`,
  },
  {
    name: 'continuous cost fingerprint serialises a draft through plain copies',
    file: 'one-piece/packages/engine/src/engine/continuous-cost.ts',
    find: `    inputs = JSON.stringify({
      cards: state.cards,
      players: state.players,
      modifiers: state.modifiers,
      activeSeat: state.activeSeat,
      turnNumber: state.turnNumber,
      phase: state.phase,
      battle: state.battle,
      koHistory: state.eventHistory.filter((event) => event.type === "characterKod"),
    });`,
    replace: `    inputs = fingerprintJson({
      cards: plainInputs(state.cards),
      players: plainInputs(state.players),
      modifiers: plainInputs(state.modifiers),
      activeSeat: state.activeSeat,
      turnNumber: state.turnNumber,
      phase: state.phase,
      battle: plainInputs(state.battle),
      koHistory: plainInputs(state.eventHistory).filter((event) => event.type === "characterKod"),
    });`,
  },
  {
    name: 'continuous cost fingerprint lists live card definitions from a plain copy',
    file: 'one-piece/packages/engine/src/engine/continuous-cost.ts',
    find: `        ...new Set(
          Object.values(state.cards)
            .filter((card) => ["leader", "character", "stage", "hand"].includes(card.zone))`,
    replace: `        ...new Set(
          Object.values(plainInputs(state.cards))
            .filter((card) => ["leader", "character", "stage", "hand"].includes(card.zone))`,
  },
  {
    name: 'permanent effects import Immer draft helpers',
    file: 'one-piece/packages/engine/src/effects/permanent.ts',
    find: `function sourceIsInPlay(state: MatchState, sourceInstanceId: string): boolean {`,
    replace: `import { plainInputs } from "@sandpiece/engine-fixes"; function sourceIsInPlay(state: MatchState, sourceInstanceId: string): boolean {`,
  },
  {
    name: 'cost setters are listed from plain copies of the cards and players',
    file: 'one-piece/packages/engine/src/effects/permanent.ts',
    find: `export function permanentSetCostEntries(state: MatchState, targetInstanceId?: string) {
  return Object.values(state.cards).flatMap((source) => {
    const handApplies =
      source.zone === "hand" &&
      (targetInstanceId === undefined || source.instanceId === targetInstanceId);
    if (!sourceIsInPlay(state, source.instanceId) && !handApplies) return [];`,
    replace: `export function permanentSetCostEntries(state: MatchState, targetInstanceId?: string) {
  const plain = { cards: plainInputs(state.cards), players: plainInputs(state.players) } as MatchState; return Object.values(plain.cards).flatMap((source) => {
    const handApplies =
      source.zone === "hand" &&
      (targetInstanceId === undefined || source.instanceId === targetInstanceId);
    if (!sourceIsInPlay(plain, source.instanceId) && !handApplies) return [];`,
  },
  // A settling pass tries the permanent cost and power effects in each order
  // that could matter and, after every step, works out every card's cost and
  // power: about 180 steps a pass on such a board. These patches give the
  // same answers with less work. The pass hands the power dependencies it
  // has already worked out to its cost model, which worked them out again
  // from the same unchanged game. The lists every step went through (card
  // ids, absolute cost settings, DON!! and temporary power) are made once
  // per pass, as the model already did for printed costs and powers.
  {
    name: 'one settling pass works out the power dependencies once',
    file: 'one-piece/packages/engine/src/engine/continuous-cost.ts',
    find: `function costModel(state: MatchState) {
  const powerProfile = orderedPowerDependencies(state);`,
    replace: `function costModel(state: MatchState, knownProfile?: ReturnType<typeof orderedPowerDependencies>) {
  const powerProfile = knownProfile ?? orderedPowerDependencies(state);`,
  },
  {
    name: 'settling passes its power dependencies to the cost model',
    file: 'one-piece/packages/engine/src/engine/continuous-cost.ts',
    find: `  const prior = state.continuousCosts;
  const model = costModel(state);`,
    replace: `  const prior = state.continuousCosts;
  const model = costModel(state, powerProfile);`,
  },
  {
    name: 'cost model lists card ids and absolute cost settings once',
    file: 'one-piece/packages/engine/src/engine/continuous-cost.ts',
    find: `  const temporary = Object.fromEntries(
    Object.keys(printed).map((id) => [id, getCostModifierTotal(state, id)]),
  );`,
    replace: `  const temporary = Object.fromEntries(
    Object.keys(printed).map((id) => [id, getCostModifierTotal(state, id)]),
  ); const printedIds = Object.keys(printed); const resolvedIds = printedIds.filter((id) => resolvedBases[id] !== null && resolvedBases[id] !== undefined); const absoluteCosts = Object.values(state.modifiers).flatMap((modifier) => (modifier.type === "setCost" ? [[modifier.targetId, Math.max(0, modifier.value ?? 0)] as const] : []));`,
  },
  {
    name: 'cost model base costs skip cards no setting reaches',
    file: 'one-piece/packages/engine/src/engine/continuous-cost.ts',
    find: `    const result = { ...printed };
    for (const id of Object.keys(result)) {
      const settings = Object.values(node.baseCostContributions ?? {}).flatMap((entry) =>
        entry[id] === undefined ? [] : [entry[id]!],
      );
      if (resolvedBases[id] !== null && resolvedBases[id] !== undefined)
        settings.push(resolvedBases[id]);
      if (settings.length) result[id] = Math.max(...settings);
    }`,
    replace: `    const result = { ...printed }; const settingEntries = Object.values(node.baseCostContributions ?? {});
    for (const id of settingEntries.length ? printedIds : resolvedIds) {
      let setting: number | undefined; for (const entry of settingEntries)
        if (entry[id] !== undefined) setting = setting === undefined ? Math.max(entry[id]!) : Math.max(setting, entry[id]!);
      const resolved = resolvedBases[id];
      if (resolved !== null && resolved !== undefined)
        setting = setting === undefined ? Math.max(resolved) : Math.max(setting, resolved);
      if (setting !== undefined) result[id] = setting;
    }`,
  },
  {
    name: 'cost model costs apply absolute settings from the list made once',
    file: 'one-piece/packages/engine/src/engine/continuous-cost.ts',
    find: `    for (const modifier of Object.values(state.modifiers)) {
      if (modifier.type === "setCost") result[modifier.targetId] = Math.max(0, modifier.value ?? 0);
    }`,
    replace: `    for (const [targetId, value] of absoluteCosts) {
      result[targetId] = value;
    }`,
  },
  {
    name: 'cost model powers add DON!! and contributions by position',
    file: 'one-piece/packages/engine/src/engine/continuous-cost.ts',
    find: `    const additions = { ...donPowers };
    if (node.stage === 1)
      for (const id of Object.keys(additions)) additions[id] += temporaryPowers[id]!;
    for (const contribution of Object.values(node.powerContributions ?? {})) {
      for (const [id, value] of Object.entries(contribution))
        additions[id] = (additions[id] ?? 0) + value;
    }
    for (const id of Object.keys(result)) result[id] += additions[id]!;`,
    replace: `    // additions[index] is the power added to powerIds[index]; powerIds are
    // the keys of result, in order. Contributions to other ids reach nothing.
    const additions = stageAdditions[node.stage === 1 ? 1 : 0]!.slice();
    for (const contribution of Object.values(node.powerContributions ?? {})) {
      for (const [id, value] of Object.entries(contribution)) {
        const index = powerIndex.get(id); if (index !== undefined) additions[index] += value; }
    }
    for (let index = 0; index < powerIds.length; index++) result[powerIds[index]!] += additions[index]!;`,
  },
  {
    name: 'cost model powers keep DON!! and temporary power by position',
    file: 'one-piece/packages/engine/src/engine/continuous-cost.ts',
    find: `  const temporaryPowers = Object.fromEntries(
    Object.keys(printedPowers).map((id) => [id, getPowerModifierTotal(state, id)]),
  );`,
    replace: `  const temporaryPowers = Object.fromEntries(
    Object.keys(printedPowers).map((id) => [id, getPowerModifierTotal(state, id)]),
  ); const powerIds = Object.keys(printedPowers); const powerIndex = new Map(powerIds.map((id, index) => [id, index])); const stageAdditions = [powerIds.map((id) => donPowers[id]!), powerIds.map((id) => donPowers[id]! + temporaryPowers[id]!)];`,
  },
  {
    name: 'cost model powers add fixed bases by position',
    file: 'one-piece/packages/engine/src/engine/continuous-cost.ts',
    find: `    if (fixedBases)
      for (const id of Object.keys(result)) result[id] = fixedBases[id]! + additions[id]!;`,
    replace: `    if (fixedBases)
      for (let index = 0; index < powerIds.length; index++) result[powerIds[index]!] = fixedBases[powerIds[index]!]! + additions[index]!;`,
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

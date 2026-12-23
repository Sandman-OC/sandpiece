// The TCG Engines packages Sandpiece uses, by the names their sources import
// each other by, mapped to their entry files in the pinned submodule, and the
// mod API's name. Both Node (tcg-resolve.mjs) and Vite (vite.config.ts) read
// this one list.
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../vendor/tcg-engines/submodules/', import.meta.url));
const onePiece = (pkg) => `${root}one-piece/packages/${pkg}/src/index.ts`;
const agnostic = (pkg) => `${root}agnostic-simulator/packages/${pkg}/src/index.ts`;

export const tcgPackages = {
  '@tcg/op-engine': onePiece('engine'),
  '@tcg/op-cards': onePiece('cards'),
  '@tcg/op-types': onePiece('types'),
  // The engine's card registry, where src/sets registers cards newer than the pin.
  '@tcg/op-cards-runtime': `${root}one-piece/packages/cards/src/runtime-catalog.ts`,
  '@tcg/op-utils': onePiece('utils'),
  // Two of the engine's own helpers, for the one rule the adapter completes
  // itself: a counter given to a card other than the one attacked (7-1-3-1-1).
  '@tcg/op-engine-shared': `${root}one-piece/packages/engine/src/shared.ts`,
  '@tcg/op-engine-state': `${root}one-piece/packages/engine/src/state.ts`,
  // The engine's own reader of printed card text into its effect format, used
  // by scripts/draft-cards.ts to draft effects for cards newer than the pin.
  '@tcg/op-card-parser': `${root}one-piece/tools/op-card-parser/src/index.ts`,
  '@tcg/engine-core': agnostic('engine-core'),
  '@tcg/bot-core': agnostic('bot-core'),
  '@tcg/protocol': agnostic('protocol'),
  '@tcg/card-model': agnostic('card-model'),
  // Not a TCG Engines package: the mod API that mods/*/ files import, so a
  // mod names it the same way wherever its folder sits.
  '@sandpiece/mod-api': fileURLToPath(new URL('../src/mods/api.ts', import.meta.url)),
  // Not a TCG Engines package either: code that scripts/engine-patches.mjs
  // splices into the engine's files imports its helpers by this name.
  '@sandpiece/engine-fixes': fileURLToPath(new URL('../src/engine/engine-fixes.ts', import.meta.url)),
};

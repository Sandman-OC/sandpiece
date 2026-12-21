// The mod folders as Node finds them on disk, for scripts, tests and the
// practice checks. The site finds the same files with Vite (index.ts).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildCatalog } from '../catalog/catalog.ts';
import { cards } from '../catalog/pool.ts';
import { indexCards, type CardIndex } from '../deck/index.ts';
import { loadMods, type ModSet, type ModSource } from './loader.ts';

let index: CardIndex | null = null;
/** The card index the loader checks card numbers against, built once. */
export function nodeCardIndex(): CardIndex {
  return (index ??= indexCards(buildCatalog(cards)));
}

function files(dir: string, extension: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => name.endsWith(extension) && statSync(join(dir, name)).isFile());
}

/**
 * Every folder in root/mods as a mod source. root is the project folder;
 * paths in problems are relative to it, such as mods/starter/mod.json.
 */
export function modSources(root = process.cwd(), modsDir = 'mods'): ModSource[] {
  const base = join(root, modsDir);
  if (!existsSync(base)) return [];
  return readdirSync(base)
    .filter((name) => statSync(join(base, name)).isDirectory())
    .map((name) => {
      const folder = `${modsDir}/${name}`;
      const abs = join(base, name);
      const manifest = join(abs, 'mod.json');
      return {
        folder,
        manifest: existsSync(manifest) ? async () => readFileSync(manifest, 'utf8') : null,
        puzzles: files(join(abs, 'puzzles'), '.ts').map((f) => ({
          path: `${folder}/puzzles/${f}`,
          load: () => import(pathToFileURL(join(abs, 'puzzles', f)).href),
        })),
        bots: files(join(abs, 'bots'), '.ts').map((f) => ({
          path: `${folder}/bots/${f}`,
          load: () => import(pathToFileURL(join(abs, 'bots', f)).href),
        })),
        decks: files(join(abs, 'decks'), '.txt').map((f) => ({
          path: `${folder}/decks/${f}`,
          text: async () => readFileSync(join(abs, 'decks', f), 'utf8'),
        })),
      };
    });
}

/** Loads every mod under root/mods. */
export function loadNodeMods(root = process.cwd(), modsDir = 'mods'): Promise<ModSet> {
  return loadMods(modSources(root, modsDir), nodeCardIndex());
}

// The mod folders as the site finds them: Vite lists every file under mods/
// when it builds, so a new mod folder needs no other file changed. Each file
// is imported on its own, so one that fails to load becomes a problem naming
// it instead of stopping the site.
import { catalog } from '../catalog/index.ts';
import { indexCards } from '../deck/index.ts';
import { loadMods, type ModSet, type ModSource } from './loader.ts';

const manifests = import.meta.glob<string>('/mods/*/mod.json', { query: '?raw', import: 'default' });
const puzzles = import.meta.glob('/mods/*/puzzles/*.ts');
const bots = import.meta.glob('/mods/*/bots/*.ts');
const decks = import.meta.glob<string>('/mods/*/decks/*.txt', { query: '?raw', import: 'default' });

function folderOf(path: string): string {
  return path.replace(/^\//, '').split('/').slice(0, 2).join('/');
}

export function viteSources(): ModSource[] {
  const sources = new Map<string, ModSource>();
  const source = (path: string) => {
    const folder = folderOf(path);
    let s = sources.get(folder);
    if (!s) sources.set(folder, (s = { folder, manifest: null, puzzles: [], bots: [], decks: [] }));
    return s;
  };
  for (const [path, load] of Object.entries(manifests)) source(path).manifest = load;
  for (const [path, load] of Object.entries(puzzles)) source(path).puzzles.push({ path: path.slice(1), load });
  for (const [path, load] of Object.entries(bots)) source(path).bots.push({ path: path.slice(1), load });
  for (const [path, text] of Object.entries(decks)) source(path).decks.push({ path: path.slice(1), text });
  return [...sources.values()];
}

let loaded: Promise<ModSet> | null = null;
/** Every mod the site was built with, loaded once. */
export function siteMods(): Promise<ModSet> {
  return (loaded ??= loadMods(viteSources(), indexCards(catalog)));
}

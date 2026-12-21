// Reads mod folders: mods/<id>/mod.json, puzzles/*.ts, bots/*.ts and
// decks/*.txt. Everything a mod gets wrong becomes a problem naming its file
// and what to change, and the rest of the mod, and every other mod, still
// loads. The site finds the folders with Vite (index.ts), Node scripts and
// tests with the file system (node.ts); both hand them here.
import { getCard } from '@tcg/op-cards';
import { checkDeck, parseDeckList, type CardIndex } from '../deck/index.ts';
import { puzzleMatch } from '../puzzles/position.ts';
import { MOD_API_VERSION, type BoardCard, type LethalPuzzle, type ModBot, type PuzzleSide } from './api.ts';

/** One mod folder's files, by their paths from the project root ("mods/starter/puzzles/01-rush.ts"). */
export interface ModSource {
  folder: string;
  /** mod.json's text, or null when the folder has none. */
  manifest: (() => Promise<string>) | null;
  puzzles: { path: string; load: () => Promise<unknown> }[];
  bots: { path: string; load: () => Promise<unknown> }[];
  decks: { path: string; text: () => Promise<string> }[];
}

export interface ModManifest {
  id: string;
  name: string;
  version: string;
  api: typeof MOD_API_VERSION;
  description?: string;
}

export interface ModProblem {
  file: string;
  message: string;
}

export interface LoadedPuzzle {
  /** "<mod id>/<puzzle id>", unique across mods. */
  key: string;
  mod: ModManifest;
  file: string;
  puzzle: LethalPuzzle;
}

export interface LoadedBot {
  key: string;
  mod: ModManifest;
  file: string;
  bot: ModBot;
}

export interface LoadedDeck {
  key: string;
  mod: ModManifest;
  file: string;
  name: string;
  leader: string;
  main: string[];
}

export interface ModSet {
  mods: ModManifest[];
  puzzles: LoadedPuzzle[];
  bots: LoadedBot[];
  decks: LoadedDeck[];
  problems: ModProblem[];
}

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VERSION = /^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/;

/** Problems found in one file. Thrown inside a file's checks, caught per file. */
class FileProblem extends Error {}

function fail(message: string): never {
  throw new FileProblem(message);
}

export async function loadMods(sources: readonly ModSource[], index: CardIndex): Promise<ModSet> {
  const set: ModSet = { mods: [], puzzles: [], bots: [], decks: [], problems: [] };
  for (const source of [...sources].sort((a, b) => a.folder.localeCompare(b.folder))) {
    await loadMod(source, index, set);
  }
  return set;
}

async function loadMod(source: ModSource, index: CardIndex, set: ModSet) {
  const manifestFile = `${source.folder}/mod.json`;
  const folderName = source.folder.split('/').pop()!;
  if (!source.manifest) {
    set.problems.push({ file: manifestFile, message: 'Missing: every mod folder needs a mod.json naming its id, name, version and api.' });
    return;
  }
  let mod: ModManifest;
  try {
    mod = checkManifest(await source.manifest(), folderName);
  } catch (error) {
    set.problems.push({ file: manifestFile, message: messageOf(error) });
    return;
  }
  set.mods.push(mod);

  const ids = new Set<string>();
  const unique = (kind: string, id: string, file: string) => {
    if (ids.has(`${kind}:${id}`)) fail(`Another ${kind} in ${source.folder} already has the id "${id}"; give this one its own.`);
    ids.add(`${kind}:${id}`);
  };

  for (const file of sortByPath(source.puzzles)) {
    try {
      const puzzle = checkPuzzle(await importDefault(file), index);
      unique('puzzle', puzzle.id, file.path);
      set.puzzles.push({ key: `${mod.id}/${puzzle.id}`, mod, file: file.path, puzzle });
    } catch (error) {
      set.problems.push({ file: file.path, message: messageOf(error) });
    }
  }
  for (const file of sortByPath(source.bots)) {
    try {
      const bot = checkBot(await importDefault(file));
      unique('bot', bot.id, file.path);
      set.bots.push({ key: `${mod.id}/${bot.id}`, mod, file: file.path, bot });
    } catch (error) {
      set.problems.push({ file: file.path, message: messageOf(error) });
    }
  }
  for (const file of sortByPath(source.decks)) {
    try {
      const name = file.path.split('/').pop()!.replace(/\.txt$/, '');
      if (!ID.test(name)) fail(`Name deck files in lowercase words joined by hyphens, such as red-rush.txt.`);
      const deck = readDeck(await file.text(), index);
      set.decks.push({ key: `${mod.id}/${name}`, mod, file: file.path, name: deck.title ?? name, leader: deck.leader, main: deck.main });
    } catch (error) {
      set.problems.push({ file: file.path, message: messageOf(error) });
    }
  }
}

function sortByPath<T extends { path: string }>(files: readonly T[]): T[] {
  return [...files].sort((a, b) => a.path.localeCompare(b.path));
}

async function importDefault(file: { load: () => Promise<unknown> }): Promise<unknown> {
  let module: unknown;
  try {
    module = await file.load();
  } catch (error) {
    fail(`Could not be loaded: ${messageOf(error)}`);
  }
  if (!module || typeof module !== 'object' || !('default' in module)) {
    fail('Has no default export. End the file with export default defineLethalPuzzle({...}) or export default defineBot({...}).');
  }
  return (module as { default: unknown }).default;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// ---------------------------------------------------------------- mod.json

function checkManifest(text: string, folderName: string): ModManifest {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    fail(`Is not valid JSON: ${messageOf(error)}`);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail('Must hold one JSON object: {"id", "name", "version", "api"}.');
  const m = data as Record<string, unknown>;
  if (typeof m.id !== 'string' || !ID.test(m.id)) fail('"id" must be lowercase words joined by hyphens, such as "my-puzzles".');
  if (m.id !== folderName) fail(`"id" is "${m.id}", but the folder is mods/${folderName}; the two must match.`);
  if (typeof m.name !== 'string' || !m.name.trim()) fail('"name" must be the mod\'s name, such as "My puzzles".');
  if (typeof m.version !== 'string' || !VERSION.test(m.version)) fail('"version" must be a version such as "1.0.0".');
  if (m.api !== MOD_API_VERSION) {
    fail(`"api" is ${JSON.stringify(m.api)}, but this Sandpiece reads mod API ${MOD_API_VERSION}; write "api": ${MOD_API_VERSION}.`);
  }
  if (m.description !== undefined && typeof m.description !== 'string') fail('"description", when given, must be text.');
  const known = new Set(['id', 'name', 'version', 'api', 'description']);
  const extra = Object.keys(m).filter((k) => !known.has(k));
  if (extra.length) fail(`Unknown field${extra.length > 1 ? 's' : ''} ${extra.map((k) => `"${k}"`).join(', ')}; mod.json holds id, name, version, api and description.`);
  return {
    id: m.id,
    name: m.name.trim(),
    version: m.version,
    api: MOD_API_VERSION,
    ...(typeof m.description === 'string' ? { description: m.description } : {}),
  };
}

// ---------------------------------------------------------------- puzzles

function cardType(index: CardIndex, id: unknown, where: string): string {
  if (typeof id !== 'string') fail(`${where} must be a card number such as "OP01-025".`);
  const card = index.get(id);
  if (!card) fail(`${where}: ${id} is not a card Sandpiece knows.`);
  if (card.id !== id) fail(`${where}: write the card's own number ${card.id}, not the printing ${id}.`);
  return card.type;
}

function checkCard(index: CardIndex, id: unknown, where: string, types: string[]) {
  const type = cardType(index, id, where);
  if (!types.includes(type)) fail(`${where}: ${id as string} is a ${type}, not a ${types.join(' or ')}.`);
  // The engine plays a card from its own registry; a card the catalog knows but
  // the engine cannot look up would fail only once the puzzle starts.
  try {
    getCard(id as string);
  } catch {
    fail(`${where}: the engine has no rules for ${id as string}.`);
  }
}

function count(value: unknown, where: string, max = 10): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > max) fail(`${where} must be a whole number from 0 to ${max}.`);
  return value;
}

function checkBoardCard(index: CardIndex, entry: unknown, where: string, types: string[]) {
  if (typeof entry === 'string') return checkCard(index, entry, where, types);
  if (!entry || typeof entry !== 'object') fail(`${where} must be a card number or { card, rested, don, playedThisTurn }.`);
  const e = entry as Partial<BoardCard> & Record<string, unknown>;
  checkCard(index, e.card, `${where}.card`, types);
  if (e.rested !== undefined && typeof e.rested !== 'boolean') fail(`${where}.rested must be true or false.`);
  if (e.don !== undefined) count(e.don, `${where}.don`);
  if (e.playedThisTurn !== undefined && typeof e.playedThisTurn !== 'boolean') fail(`${where}.playedThisTurn must be true or false.`);
}

function cardList(index: CardIndex, value: unknown, where: string, types: string[], max: number) {
  if (value === undefined) return;
  if (!Array.isArray(value)) fail(`${where} must be a list of card numbers.`);
  if (value.length > max) fail(`${where} holds ${value.length} cards; at most ${max}.`);
  value.forEach((id, i) => checkCard(index, id, `${where}[${i}]`, types));
}

const MAIN_DECK_TYPES = ['character', 'event', 'stage'];

function checkSide(index: CardIndex, side: unknown, name: 'you' | 'opponent') {
  if (!side || typeof side !== 'object') fail(`"${name}" must describe that player's side: leader, life and don at least.`);
  const s = side as PuzzleSide & Record<string, unknown>;
  checkBoardCard(index, s.leader, `${name}.leader`, ['leader']);
  if (s.characters !== undefined) {
    if (!Array.isArray(s.characters)) fail(`${name}.characters must be a list.`);
    if (s.characters.length > 5) fail(`${name}.characters holds ${s.characters.length}; a player has at most 5 Characters.`);
    s.characters.forEach((c, i) => checkBoardCard(index, c, `${name}.characters[${i}]`, ['character']));
  }
  if (s.stage !== undefined) checkBoardCard(index, s.stage, `${name}.stage`, ['stage']);
  cardList(index, s.hand, `${name}.hand`, MAIN_DECK_TYPES, 20);
  if (typeof s.life === 'number') count(s.life, `${name}.life`, 6);
  else if (Array.isArray(s.life)) cardList(index, s.life, `${name}.life`, MAIN_DECK_TYPES, 6);
  else fail(`${name}.life must be a number of Life cards or a list of them, top first.`);
  if (!s.don || typeof s.don !== 'object') fail(`${name}.don must say how many DON!! are active: { active: 3 }.`);
  const active = count(s.don.active, `${name}.don.active`);
  const rested = s.don.rested === undefined ? 0 : count(s.don.rested, `${name}.don.rested`);
  if (s.don.deck !== undefined) count(s.don.deck, `${name}.don.deck`);
  const leaderDon = typeof s.leader === 'object' ? (s.leader.don ?? 0) : 0;
  const attached = leaderDon + (s.characters ?? []).reduce<number>((n, c) => n + (typeof c === 'object' ? (c.don ?? 0) : 0), 0);
  if (active + rested + attached > 10) fail(`${name} has ${active + rested + attached} DON!! on the field; a player has 10.`);
  cardList(index, s.deckTop, `${name}.deckTop`, MAIN_DECK_TYPES, 40);
  if (s.deckSize !== undefined) {
    const size = count(s.deckSize, `${name}.deckSize`, 50);
    if (size <= (s.deckTop?.length ?? 0)) fail(`${name}.deckSize is ${size}; make it more than the ${s.deckTop?.length ?? 0} deckTop cards, so a draw never empties the deck.`);
  }
  cardList(index, s.trash, `${name}.trash`, MAIN_DECK_TYPES, 50);
  const known = new Set(['leader', 'characters', 'stage', 'hand', 'life', 'don', 'deckTop', 'deckSize', 'trash']);
  const extra = Object.keys(s).filter((k) => !known.has(k));
  if (extra.length) fail(`${name} has unknown field${extra.length > 1 ? 's' : ''} ${extra.join(', ')}.`);
}

function text(value: unknown, where: string, max: number): string {
  if (typeof value !== 'string' || !value.trim()) fail(`"${where}" must be some text.`);
  if (value.length > max) fail(`"${where}" is ${value.length} characters long; keep it to ${max}.`);
  return value;
}

export function checkPuzzle(value: unknown, index: CardIndex): LethalPuzzle {
  if (!value || typeof value !== 'object' || (value as { kind?: unknown }).kind !== 'lethal-puzzle') {
    fail('The default export is not a puzzle: wrap it in defineLethalPuzzle({...}) from @sandpiece/mod-api.');
  }
  const p = value as LethalPuzzle;
  if (p.api !== MOD_API_VERSION) fail(`Made for mod API ${String(p.api)}; this Sandpiece reads API ${MOD_API_VERSION}.`);
  if (typeof p.id !== 'string' || !ID.test(p.id)) fail('"id" must be lowercase words joined by hyphens, such as "rush-finish".');
  text(p.title, 'title', 60);
  text(p.summary, 'summary', 300);
  text(p.hint, 'hint', 300);
  if (![1, 2, 3, 4, 5].includes(p.difficulty)) fail('"difficulty" must be 1, 2, 3, 4 or 5.');
  if (p.goal !== 'win-this-turn') fail('"goal" must be "win-this-turn", the one goal mod API 1 has.');
  if (!p.turn || typeof p.turn !== 'object') fail('"turn" must be { number, youWentFirst }.');
  if (typeof p.turn.number !== 'number' || !Number.isInteger(p.turn.number) || p.turn.number < 3) {
    fail('"turn.number" must be a whole number of 3 or more: neither player may attack on their own first turn.');
  }
  if (typeof p.turn.youWentFirst !== 'boolean') fail('"turn.youWentFirst" must be true or false.');
  if (p.turn.youWentFirst !== (p.turn.number % 2 === 1)) {
    fail(`On turn ${p.turn.number} it is the turn of the player who went ${p.turn.number % 2 === 1 ? 'first' : 'second'}; set youWentFirst to ${p.turn.number % 2 === 1}.`);
  }
  if (typeof p.showOpponentHand !== 'boolean') fail('"showOpponentHand" must be true or false.');
  checkSide(index, p.you, 'you');
  checkSide(index, p.opponent, 'opponent');
  try {
    puzzleMatch(p);
  } catch (error) {
    fail(`The engine could not set up this position: ${messageOf(error)}`);
  }
  return p;
}

// ---------------------------------------------------------------- bots

export function checkBot(value: unknown): ModBot {
  if (!value || typeof value !== 'object' || (value as { kind?: unknown }).kind !== 'bot') {
    fail('The default export is not a bot: wrap it in defineBot({...}) from @sandpiece/mod-api.');
  }
  const b = value as ModBot;
  if (b.api !== MOD_API_VERSION) fail(`Made for mod API ${String(b.api)}; this Sandpiece reads API ${MOD_API_VERSION}.`);
  if (typeof b.id !== 'string' || !ID.test(b.id)) fail('"id" must be lowercase words joined by hyphens, such as "attack-first".');
  text(b.name, 'name', 40);
  text(b.description, 'description', 200);
  if (typeof b.choose !== 'function') fail('"choose" must be a function: choose(context) returns one of context.moves.');
  return b;
}

// ---------------------------------------------------------------- decks

function readDeck(raw: string, index: CardIndex): { leader: string; main: string[]; title: string | null } {
  const parsed = parseDeckList(raw, index);
  if (parsed.problems.length) {
    const first = parsed.problems[0]!;
    fail(`Line ${first.line} ("${first.text}"): ${first.reason}`);
  }
  if (!parsed.leader) fail('Names no Leader; add a line such as 1xST01-001.');
  const deck = { id: 'mod', name: 'mod', leader: parsed.leader, main: parsed.main, regulation: 'extra' as const };
  const broken = checkDeck(deck, index).rules.filter((r) => !r.passed);
  if (broken.length) fail(broken.map((r) => r.reason).join(' '));
  // A first comment line names the deck: "# Red rush".
  const titleLine = raw.split(/\r?\n/).find((l) => l.trim().startsWith('#'));
  return {
    leader: parsed.leader,
    main: parsed.main.flatMap((e) => Array.from({ length: e.count }, () => e.cardId)),
    title: titleLine ? titleLine.trim().replace(/^#+\s*/, '') || null : null,
  };
}

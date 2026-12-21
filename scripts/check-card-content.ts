// Fails when this repository's own files hold One Piece card text, card
// images or a copied card list. The cards are Bandai's: TCG Engines' MIT
// licence covers its code, not their words or art, so Sandpiece reads them
// from the pinned submodule at build time and never commits them.
//
//   node --import ./scripts/tcg-resolve.mjs scripts/check-card-content.ts           tracked files as they are on disk
//   node --import ./scripts/tcg-resolve.mjs scripts/check-card-content.ts --staged  files as they are about to be committed
//
// Exit codes: 0 clean, 1 card content found, 2 the check could not run (most
// often the submodule is not checked out). It never passes without the card
// list, so a missing submodule cannot let card text through.
//
// A picture Sandpiece draws itself, such as an app icon, goes in
// .card-content-allow (one path a line) after a person has looked at it.
//
// Cards newer than the engine pin keep no text in the submodule or here, so
// their text comes from the official card list saved by npm run
// fetch:official. While src/sets holds such cards, the check needs that file
// too, for the same reason it needs the submodule.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { OfficialCards } from '../src/sets/official-cards.ts';

export interface CardText {
  id: string;
  effect?: string;
  trigger?: string;
  i18n?: Record<string, { effect?: string } | undefined>;
}

export interface RepoFile {
  path: string;
  content: Buffer;
}

export interface Finding {
  path: string;
  reason: string;
}

// Shorter pieces of card text are game terms every rules page uses ("draw 1
// card", "rest this character"); 40 normalised characters is about seven
// words, long enough that a match is a copied sentence, not a term.
export const MIN_PHRASE_LENGTH = 40;

// A deck lists at most 51 different cards and a puzzle a handful, so a file
// naming 100 or more different cards is a copied card list.
export const MAX_CARD_IDS = 100;

const IMAGE_EXTENSIONS = /\.(png|jpe?g|gif|webp|avif|bmp|tiff?|ico|heic|heif|svg|psd)$/i;

export function normalise(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/**
 * Every sentence or bracketed piece of every card's text, normalised, that is
 * long enough to identify copied text.
 */
export function cardPhrases(cards: readonly CardText[]): Set<string> {
  const phrases = new Set<string>();
  for (const card of cards) {
    const texts = [card.effect, card.trigger, ...Object.values(card.i18n ?? {}).map((l) => l?.effect)];
    for (const text of texts) {
      if (!text) continue;
      for (const piece of text.split(/[[\]()]|(?<=[.!?])\s+/)) {
        const phrase = normalise(piece);
        if (phrase.length >= MIN_PHRASE_LENGTH) phrases.add(phrase);
      }
    }
  }
  return phrases;
}

function isImageBytes(b: Buffer): boolean {
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return true;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return true;
  if (b.length >= 6 && /^GIF8[79]a$/.test(b.subarray(0, 6).toString('latin1'))) return true;
  if (b.length >= 12 && b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return true;
  if (b.length >= 12 && b.subarray(4, 12).toString('latin1').match(/^ftyp(avif|heic|heix|mif1)$/)) return true;
  return false;
}

export function findCardContent(
  files: readonly RepoFile[],
  phrases: ReadonlySet<string>,
  cardIds: ReadonlySet<string>,
  allowed: ReadonlySet<string> = new Set(),
): Finding[] {
  const findings: Finding[] = [];
  for (const { path, content } of files) {
    if (allowed.has(path)) continue;
    if (IMAGE_EXTENSIONS.test(path) || isImageBytes(content)) {
      findings.push({ path, reason: 'an image; card art and screenshots of cards stay out of the repository' });
      continue;
    }
    if (content.includes(0)) continue;
    const text = content.toString('utf8');
    const flat = normalise(text);
    for (const phrase of phrases) {
      if (flat.includes(phrase)) {
        findings.push({ path, reason: `card text: "${phrase}"` });
        break;
      }
    }
    const ids = new Set(text.match(/\b[A-Z]{1,3}\d{0,2}-\d{3}\b/g)?.filter((id) => cardIds.has(id)));
    if (ids.size >= MAX_CARD_IDS) {
      findings.push({ path, reason: `a card list: it names ${ids.size} different cards` });
    }
  }
  return findings;
}

function git(root: string, args: string[]): Buffer {
  return execFileSync('git', args, { cwd: root, maxBuffer: 1 << 30 });
}

/** Tracked files, skipping submodules: their own repositories are not ours to check. */
export function repoFiles(root: string, staged: boolean): RepoFile[] {
  const entries = git(root, ['ls-files', '--stage', '-z']).toString('utf8').split('\0').filter(Boolean);
  const files: RepoFile[] = [];
  for (const entry of entries) {
    const [meta, path] = entry.split('\t') as [string, string];
    const [mode, blob] = meta.split(' ') as [string, string];
    if (mode === '160000') continue;
    if (staged) {
      files.push({ path, content: git(root, ['cat-file', 'blob', blob]) });
    } else if (existsSync(join(root, path))) {
      files.push({ path, content: readFileSync(join(root, path)) });
    }
  }
  return files;
}

export const OFFICIAL_CARDS = '.cache/official-cards.json';

/** The official card list's text, one entry a printing, in the shape the phrase reader takes. */
export function officialCardTexts(list: OfficialCards): CardText[] {
  return Object.values(list.series)
    .flat()
    .map((c) => ({ id: c.cardId, ...(c.effect && { effect: c.effect }), ...(c.trigger && { trigger: c.trigger }) }));
}

function readAllowList(root: string): Set<string> {
  const file = join(root, '.card-content-allow');
  if (!existsSync(file)) return new Set();
  return new Set(
    readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#')),
  );
}

async function main(): Promise<number> {
  const root = git(process.cwd(), ['rev-parse', '--show-toplevel']).toString('utf8').trim();
  const staged = process.argv.includes('--staged');
  let cards: readonly CardText[];
  try {
    ({ allCards: cards } = (await import('@tcg/op-cards')) as { allCards: readonly CardText[] });
  } catch (error) {
    console.error('check-card-content: could not load the card list from vendor/tcg-engines.');
    console.error('Check out the submodule first: git -c core.longpaths=true submodule update --init');
    console.error(String(error));
    return 2;
  }
  if (cards.length === 0) {
    console.error('check-card-content: the card list is empty, so nothing could be checked.');
    return 2;
  }
  const { definitions } = await import('../src/sets/cards/index.ts');
  // Beside this script, like the card definitions it pairs with.
  const official = fileURLToPath(new URL(`../${OFFICIAL_CARDS}`, import.meta.url));
  if (definitions.length > 0 && !existsSync(official)) {
    console.error(`check-card-content: ${OFFICIAL_CARDS} is missing, so the text of the ${definitions.length} cards newer`);
    console.error('than the engine pin could not be checked. Run npm run fetch:official first.');
    return 2;
  }
  const newer = existsSync(official) ? officialCardTexts(JSON.parse(readFileSync(official, 'utf8')) as OfficialCards) : [];
  const phrases = cardPhrases([...cards, ...newer]);
  const ids = new Set([...cards.map((c) => c.id), ...definitions.map((d) => d.id)]);
  const files = repoFiles(root, staged);
  const findings = findCardContent(files, phrases, ids, readAllowList(root));
  if (findings.length > 0) {
    console.error(`check-card-content: ${findings.length} file(s) hold card content, which must not be committed:`);
    for (const f of findings) console.error(`  ${f.path}: ${f.reason}`);
    return 1;
  }
  console.log(
    `check-card-content: ${files.length} files clean against ${ids.size} cards (${phrases.size} phrases, ${newer.length} official printings).`,
  );
  return 0;
}

if (import.meta.main) process.exitCode = await main();

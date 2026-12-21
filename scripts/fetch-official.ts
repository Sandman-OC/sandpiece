// Reads the official English card list's series pages and saves two files:
//
// - .cache/official-cardlist.json: for each printing, its block icon and the
//   series it is listed in. The catalog reads it for block icons and for which
//   product an EB-04 card came in; it builds without it, leaving those empty.
// - .cache/official-cards.json: each printing's printed data and text. The
//   catalog shows the text of cards newer than the engine pin from it,
//   scripts/draft-cards.ts drafts their effects from it, and the card content
//   check reads it so their text cannot be committed either.
//
// - .cache/card-images/<printing>.png: the picture of each printing of the
//   cards newer than the engine pin, of their later reprints, and of every
//   printing the catalog adds from the official list (src/catalog/
//   official-printings.ts), which the app serves itself (see cardImageUrl in
//   src/sets/define.ts). Only pictures not saved yet are downloaded, on every
//   run.
//
//   npm run fetch:official                 read the list again
//   npm run fetch:official -- --if-missing  only when a file is missing (the build does this)
//   npm run fetch:official -- --no-images   the lists only, no pictures (CI does this)
//
// The lists name thousands of cards, the second holds Bandai's card text and
// the pictures are Bandai's art, so .cache/ is never committed.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { OTHER_PRODUCT_SERIES, SETS } from '../src/catalog/sets.ts';
import type { OfficialCardList, OfficialEntry } from '../src/catalog/official.ts';
import { officialPrintings } from '../src/catalog/official-printings.ts';
import { cards as pool } from '../src/catalog/pool.ts';
import { parseCardEntries, type OfficialCards } from '../src/sets/official-cards.ts';
import { definitions } from '../src/sets/cards/index.ts';
import { officialImageUrl } from '../src/sets/define.ts';
import { reprints } from '../src/sets/reprints.ts';

const LIST = 'https://en.onepiece-cardgame.com/cardlist/?series=';
// One request at a time, with a pause, to stay a light visitor.
const PAUSE_MS = 750;

/** The printings on one series page: id as the site writes it, and its block icon. */
export function parseSeriesPage(html: string): OfficialEntry[] {
  const entries: OfficialEntry[] = [];
  for (const chunk of html.split('<dl class="modalCol" id="').slice(1)) {
    const id = chunk.slice(0, chunk.indexOf('"'));
    const block = /class="block"><h3>[\s\S]*?<\/h3>\s*([^<\s]*)/.exec(chunk)?.[1] ?? '';
    entries.push({ id, block: block === '' || block === '-' ? null : block });
  }
  return entries;
}

const IMAGES = '.cache/card-images';

/** Saves the pictures of newer printings not saved yet; false when one could not be read. */
async function saveImages(): Promise<boolean> {
  if (process.argv.includes('--no-images')) return true;
  const list = JSON.parse(readFileSync('.cache/official-cards.json', 'utf8')) as OfficialCards;
  const printings = [
    ...definitions.flatMap((d) => d.printings.map((p) => p.id)),
    ...reprints.map((r) => r.printing),
    ...[...officialPrintings(pool, list).values()].flat().map((p) => p.id),
  ];
  const missing = printings.filter((id) => !existsSync(`${IMAGES}/${id}.png`));
  if (missing.length === 0) return true;
  mkdirSync(IMAGES, { recursive: true });
  let ok = true;
  for (const id of missing) {
    const response = await fetch(officialImageUrl(id), { headers: { 'user-agent': 'Mozilla/5.0 (card list reader)' } });
    if (response.ok && response.headers.get('content-type') === 'image/png') {
      writeFileSync(`${IMAGES}/${id}.png`, new Uint8Array(await response.arrayBuffer()));
    } else {
      console.error(`picture ${id}: HTTP ${response.status}`);
      ok = false;
    }
    await wait(PAUSE_MS);
  }
  console.log(`saved ${missing.length} card pictures in ${IMAGES}/`);
  return ok;
}

async function main(): Promise<number> {
  if (process.argv.includes('--if-missing') && existsSync('.cache/official-cardlist.json') && existsSync('.cache/official-cards.json')) {
    console.log('fetch-official: the official card list is already saved in .cache/.');
    return (await saveImages()) ? 0 : 1;
  }
  const series = [
    ...new Set([...SETS.flatMap((s) => s.products.map((p) => p.seriesId)), OTHER_PRODUCT_SERIES]),
  ].filter((n): n is number => typeof n === 'number');
  const fetchedAt = new Date().toISOString().slice(0, 10);
  const list: OfficialCardList = { fetchedAt, series: {} };
  const cards: OfficialCards = { fetchedAt, series: {} };
  for (const id of series) {
    const response = await fetch(`${LIST}${id}`, { headers: { 'user-agent': 'Mozilla/5.0 (card list reader)' } });
    if (!response.ok) {
      console.error(`series ${id}: HTTP ${response.status}`);
      return 1;
    }
    const html = await response.text();
    const entries = parseSeriesPage(html);
    if (entries.length === 0) {
      console.error(`series ${id}: no cards found; the page layout may have changed.`);
      return 1;
    }
    list.series[id] = entries;
    cards.series[id] = parseCardEntries(html);
    console.log(`series ${id}: ${entries.length} printings`);
    await wait(PAUSE_MS);
  }
  mkdirSync('.cache', { recursive: true });
  writeFileSync('.cache/official-cardlist.json', JSON.stringify(list));
  writeFileSync('.cache/official-cards.json', JSON.stringify(cards));
  console.log(`saved ${Object.values(list.series).flat().length} printings from ${series.length} series`);
  return (await saveImages()) ? 0 : 1;
}

if (import.meta.main) process.exitCode = await main();

// Reads recent One Piece tournaments from Limitless's public API and saves
// the deck lists their players published, as the field Pro guesses from
// (src/field/). Only card numbers and counts are kept, with the event, its
// date and the list's placing: no card names, text or pictures, and no
// player names.
//
//   npm run fetch:field                      the last 120 days
//   npm run fetch:field -- --days 60         a shorter window
//
// The app itself never calls Limitless: it reads the snapshot this saves.
// The API allows 50 requests in 5 minutes and says how many are left in its
// RateLimit header; the script waits out the window when it runs low, so a
// full refresh takes about ten minutes.
//
// Each list is its own file (src/field/lists/<event>-<n>.json): a list names
// at most 51 cards, as a deck does, and no file may name 100 or more
// (scripts/check-card-content.ts). src/field/index.ts is written to import
// them, and src/field/meta.json holds how many players chose each of the
// most played Leaders, decks published or not.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { buildCatalog } from '../src/catalog/catalog.ts';
import { cards as pool } from '../src/catalog/pool.ts';
import { checkDeck, indexCards } from '../src/deck/index.ts';
import type { FieldList, FieldMeta } from '../src/field/types.ts';

const API = 'https://play.limitlesstcg.com/api';
const OUT = 'src/field';
// Leaders kept in meta.json: enough for every Leader a gauntlet would name,
// and well under the 100 different cards a file may name.
const META_LEADERS = 40;
// Events this small are often casual: their standings say little about the field.
const MIN_PLAYERS = 8;

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

let remaining = Infinity;
let resetSeconds = 300;

async function get<T>(path: string): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    if (remaining <= 1) {
      console.log(`  waiting ${resetSeconds} s for the API's rate limit`);
      await wait(resetSeconds * 1000);
      remaining = Infinity;
    }
    const response = await fetch(`${API}${path}`, { headers: { 'user-agent': 'sandpiece-field-snapshot' } });
    // RateLimit: "50-in-5min"; r=49; t=300 (requests left, seconds until the window resets).
    const limit = response.headers.get('ratelimit');
    const r = limit && /\br=(\d+)/.exec(limit);
    const t = limit && /\bt=(\d+)/.exec(limit);
    if (r) remaining = Number(r[1]);
    if (t) resetSeconds = Number(t[1]) + 1;
    if (response.status === 429 && attempt < 3) {
      remaining = 0;
      resetSeconds = Number(response.headers.get('retry-after') ?? resetSeconds);
      continue;
    }
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    return (await response.json()) as T;
  }
}

interface Tournament {
  id: string;
  game: string;
  name: string;
  date: string;
  format: string | null;
  players: number;
}
interface ListCard {
  count: number;
  set: string;
  number: string;
}
interface Standing {
  placing: number | null;
  deck?: { id?: string } | null;
  decklist?: { leader?: { set: string; number: string } } & Record<string, ListCard[] | { set: string; number: string } | undefined>;
}

const cardId = (c: { set: string; number: string }) => `${c.set}-${c.number}`;

async function main(): Promise<number> {
  const days = Number(arg('days', '120'));
  const since = Date.now() - days * 86_400_000;
  const games = await get<{ id: string; name: string }[]>('/games');
  const game = games.find((g) => g.name === 'One Piece Card Game');
  if (!game) throw new Error('Limitless lists no One Piece Card Game.');

  const tournaments: Tournament[] = [];
  for (let page = 1; ; page++) {
    const batch = await get<Tournament[]>(`/tournaments?game=${game.id}&limit=100&page=${page}`);
    tournaments.push(...batch.filter((t) => Date.parse(t.date) >= since));
    if (batch.length < 100 || batch.some((t) => Date.parse(t.date) < since)) break;
  }
  // Standard play only: Extra format events allow cards Standard does not.
  const events = tournaments.filter((t) => t.players >= MIN_PLAYERS && (t.format ?? 'STANDARD') === 'STANDARD');
  console.log(`${events.length} events of ${MIN_PLAYERS} or more players since ${new Date(since).toISOString().slice(0, 10)}.`);

  const known = new Set(pool.map((c) => c.id));
  const index = indexCards(buildCatalog(pool));
  const lists: FieldList[] = [];
  const players = new Map<string, number>();
  let refused = 0;
  for (const [i, event] of events.entries()) {
    const standings = await get<Standing[]>(`/tournaments/${event.id}/standings`);
    let kept = 0;
    for (const s of standings) {
      const leader = s.decklist?.leader ? cardId(s.decklist.leader) : s.deck?.id;
      if (leader) players.set(leader, (players.get(leader) ?? 0) + 1);
      if (!s.decklist?.leader) continue;
      const main: Record<string, number> = {};
      for (const [section, entries] of Object.entries(s.decklist)) {
        if (section === 'leader' || !Array.isArray(entries)) continue;
        for (const c of entries) main[cardId(c)] = (main[cardId(c)] ?? 0) + c.count;
      }
      const ids = Object.keys(main);
      // A list the deck builder would refuse (a card the catalog does not
      // hold, a banned card, a set Standard no longer allows) is left out.
      const deck = { id: 'field', name: 'field', leader: leader!, main: ids.map((id) => ({ cardId: id, count: main[id]! })) };
      if (!known.has(deck.leader) || !ids.every((id) => known.has(id)) || !checkDeck(deck, index).legal) {
        refused++;
        continue;
      }
      lists.push({
        leader: deck.leader,
        event: { id: event.id, name: event.name, date: event.date.slice(0, 10), players: event.players },
        placing: s.placing,
        cards: Object.fromEntries(ids.sort().map((id) => [id, main[id]!])),
      });
      kept++;
    }
    console.log(`  ${i + 1}/${events.length} ${event.date.slice(0, 10)} ${event.players} players: ${kept} lists`);
  }

  mkdirSync(`${OUT}/lists`, { recursive: true });
  for (const file of readdirSync(`${OUT}/lists`)) rmSync(`${OUT}/lists/${file}`);
  lists.sort((a, b) => (a.event.date === b.event.date ? 0 : a.event.date < b.event.date ? 1 : -1));
  const names: string[] = [];
  const perEvent = new Map<string, number>();
  for (const list of lists) {
    const n = (perEvent.get(list.event.id) ?? 0) + 1;
    perEvent.set(list.event.id, n);
    const name = `${list.event.id}-${n}`;
    names.push(name);
    writeFileSync(`${OUT}/lists/${name}.json`, `${JSON.stringify(list, null, 1)}\n`);
  }
  const meta: FieldMeta = {
    source: 'Limitless (play.limitlesstcg.com) public API',
    fetched: new Date().toISOString().slice(0, 10),
    days,
    events: events.length,
    leaders: [...players]
      .filter(([leader]) => known.has(leader))
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .slice(0, META_LEADERS)
      .map(([leader, n]) => ({ leader, players: n })),
  };
  writeFileSync(`${OUT}/meta.json`, `${JSON.stringify(meta, null, 1)}\n`);
  writeFileSync(
    `${OUT}/index.ts`,
    [
      '// Written by scripts/fetch-field.ts (npm run fetch:field); do not edit.',
      "import type { FieldList, FieldMeta } from './types.ts';",
      "import meta from './meta.json' with { type: 'json' };",
      ...names.map((name, i) => `import l${i} from './lists/${name}.json' with { type: 'json' };`),
      '',
      'export const fieldMeta: FieldMeta = meta;',
      `export const fieldLists: readonly FieldList[] = [${names.map((_, i) => `l${i}`).join(', ')}];`,
      '',
    ].join('\n'),
  );
  console.log(`Saved ${lists.length} lists for ${new Set(lists.map((l) => l.leader)).size} Leaders; left out ${refused} the catalog cannot play.`);
  return 0;
}

process.exitCode = await main();

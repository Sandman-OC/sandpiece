// The deck guide (#guide): one deck read against its Leader's tournament
// lists, its cost curve and counters against theirs, its opening odds, and
// its Leader's real matchups. Everything here is counted from the deck, the
// saved field (src/field/) and the catalog's printed numbers; no card text.
import { wilson } from '../arena/arena.ts';
import { deckTypes, listDistance, type DeckType } from '../field/deck-types.ts';
import type { FieldList, FieldMatchups } from '../field/types.ts';

/** Card number to copies, as a field list keeps its main deck. */
export type Counts = Readonly<Record<string, number>>;

/** The printed numbers the guide reads from a card. */
export interface CardFacts {
  type: string;
  cost: number | null;
  counter: number | null;
}
export type FactsOf = (cardId: string) => CardFacts | undefined;

/** A card most lists run is one at least half of them do; few is a quarter or fewer. */
export const MOST_SHARE = 0.5;
export const FEW_SHARE = 0.25;

export interface CardRow {
  cardId: string;
  /** Lists that run the card, out of all the Leader's lists. */
  lists: number;
  /** The copies those lists run on average; 0 when none do. */
  listCopies: number;
  /** The deck's copies; 0 without a deck. */
  yours: number;
}

export interface ListComparison {
  lists: number;
  /** Cards every list runs. */
  everyList: CardRow[];
  /** Cards at least half the lists run, not every one, that the deck lacks. */
  missing: CardRow[];
  /** Cards the deck runs that a quarter or fewer of the lists do. */
  unusual: CardRow[];
  /** The deck types (src/field/deck-types.ts) and the one the deck is nearest. */
  types: readonly DeckType[];
  closest: number;
}

const byCopiesThenId = (a: CardRow, b: CardRow) => b.lists - a.lists || b.listCopies - a.listCopies || (a.cardId < b.cardId ? -1 : 1);

function row(cardId: string, lists: readonly FieldList[], deck: Counts): CardRow {
  const running = lists.filter((l) => (l.cards[cardId] ?? 0) > 0);
  const copies = running.reduce((s, l) => s + l.cards[cardId]!, 0);
  return { cardId, lists: running.length, listCopies: running.length ? copies / running.length : 0, yours: deck[cardId] ?? 0 };
}

/**
 * The deck against one Leader's lists. Without a deck (an empty one), the
 * cards every list and most lists run are still listed, and the closest
 * type is the largest.
 */
export function compareToLists(deck: Counts, lists: readonly FieldList[]): ListComparison | null {
  if (!lists.length) return null;
  const ids = [...new Set(lists.flatMap((l) => Object.keys(l.cards)))];
  const rows = ids.map((id) => row(id, lists, deck));
  const everyList = rows.filter((r) => r.lists === lists.length).sort(byCopiesThenId);
  const hasDeck = Object.keys(deck).length > 0;
  const missing = rows
    .filter((r) => r.lists < lists.length && r.lists >= MOST_SHARE * lists.length && (!hasDeck || r.yours === 0))
    .sort(byCopiesThenId);
  const unusual = Object.keys(deck)
    .map((id) => row(id, lists, deck))
    .filter((r) => r.yours > 0 && r.lists <= FEW_SHARE * lists.length)
    .sort((a, b) => a.lists - b.lists || b.yours - a.yours || (a.cardId < b.cardId ? -1 : 1));
  const types = deckTypes(lists);
  let closest = 0;
  if (hasDeck) {
    const asList = { cards: deck } as FieldList;
    const mean = (t: DeckType) => t.lists.reduce((s, l) => s + listDistance(asList, l), 0) / t.lists.length;
    for (let i = 1; i < types.length; i++) if (mean(types[i]!) < mean(types[closest]!)) closest = i;
  }
  return { lists: lists.length, everyList, missing, unusual, types, closest };
}

/** Costs 0 to 9 one by one; 10 and above share the last slot. */
export const CURVE_TOP = 10;

export interface Shape {
  /** Main-deck cards at each cost, index CURVE_TOP holding 10 and above. */
  curve: number[];
  /** The sum of every card's printed counter value. */
  counterTotal: number;
  /** Cards printed with a counter value. */
  counterCards: number;
}

/** The deck's cost curve and counters, from the catalog's printed numbers. */
export function deckShape(deck: Counts, facts: FactsOf): Shape {
  const curve = Array<number>(CURVE_TOP + 1).fill(0);
  let counterTotal = 0;
  let counterCards = 0;
  for (const [id, n] of Object.entries(deck)) {
    const f = facts(id);
    if (!f) continue;
    if (f.cost !== null) curve[Math.min(f.cost, CURVE_TOP)]! += n;
    if (f.counter) {
      counterTotal += f.counter * n;
      counterCards += n;
    }
  }
  return { curve, counterTotal, counterCards };
}

/** The lists' average shape: each slot is the mean over the lists. */
export function averageShape(lists: readonly FieldList[], facts: FactsOf): Shape | null {
  if (!lists.length) return null;
  const shapes = lists.map((l) => deckShape(l.cards, facts));
  const mean = (f: (s: Shape) => number) => shapes.reduce((s, x) => s + f(x), 0) / shapes.length;
  return {
    curve: shapes[0]!.curve.map((_, i) => mean((s) => s.curve[i]!)),
    counterTotal: mean((s) => s.counterTotal),
    counterCards: mean((s) => s.counterCards),
  };
}

/** Ways to choose k of n. */
function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

export const HAND_SIZE = 5;

export interface OpeningOdds {
  /** 1-cost and 2-cost Characters in the deck. */
  hits: number;
  deckSize: number;
  /** The chance the first 5 cards hold at least one. */
  keep: number;
  /** The same, redrawing a hand that holds none: the redraw is 5 fresh cards from the whole deck. */
  withRedraw: number;
}

/** The chance a 5-card hand holds at least one of `hits` cards in a deck of `deckSize`, by the hypergeometric law. */
export function atLeastOne(hits: number, deckSize: number, hand = HAND_SIZE): number {
  return 1 - choose(deckSize - hits, hand) / choose(deckSize, hand);
}

export function openingOdds(deck: Counts, facts: FactsOf): OpeningOdds {
  let hits = 0;
  let deckSize = 0;
  for (const [id, n] of Object.entries(deck)) {
    deckSize += n;
    const f = facts(id);
    if (f?.type === 'character' && (f.cost === 1 || f.cost === 2)) hits += n;
  }
  const keep = deckSize >= HAND_SIZE ? atLeastOne(hits, deckSize) : 0;
  return { hits, deckSize, keep, withRedraw: 1 - (1 - keep) ** 2 };
}

/** Fewer decided matches than this are marked as few. */
export const FEW_MATCHES = 20;
/** Matchups are shown against this many of the most played Leaders. */
export const MATCHUP_LEADERS = 8;

export interface MatchupRow {
  opponent: string;
  wins: number;
  losses: number;
  /** Ties and double losses, counted but left out of the rate. */
  other: number;
  /** Wins out of decided matches, with its 95% Wilson interval; null with none decided. */
  rate: number | null;
  interval: [number, number] | null;
  few: boolean;
}

/**
 * The Leader's record against the most played other Leaders, its own wins
 * first. `played` is the field's Leaders, most played first (meta.json).
 */
export function leaderMatchups(leader: string, matchups: FieldMatchups, played: readonly string[]): MatchupRow[] {
  return played
    .filter((l) => l !== leader)
    .slice(0, MATCHUP_LEADERS)
    .map((opponent) => {
      const pair = matchups.pairs.find((p) => p.leaders.includes(leader) && p.leaders.includes(opponent));
      const first = pair?.leaders[0] === leader;
      const wins = pair ? (first ? pair.wins : pair.losses) : 0;
      const losses = pair ? (first ? pair.losses : pair.wins) : 0;
      const decided = wins + losses;
      return {
        opponent,
        wins,
        losses,
        other: pair ? pair.ties + pair.doubleLosses : 0,
        rate: decided ? wins / decided : null,
        interval: decided ? wilson(wins, decided) : null,
        few: decided < FEW_MATCHES,
      };
    });
}

/**
 * The guide's address: #guide/<Leader>, then the deck as copies x number,
 * comma-separated, so a reload or a shared link keeps it.
 */
export function guideHash(leader: string, main?: Counts | readonly { cardId: string; count: number }[]): string {
  const entries = !main ? [] : Array.isArray(main) ? main.map((e) => [e.cardId, e.count] as const) : Object.entries(main);
  const deck = entries
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `${n}x${id}`)
    .join(',');
  return `#guide/${encodeURIComponent(leader)}${deck ? `/${deck}` : ''}`;
}

/** Reads #guide/<Leader>[/<deck>]; unreadable entries are dropped. */
export function readGuideHash(hash: string): { leader: string | null; deck: Record<string, number> } {
  const [view, leader, deck] = hash.replace(/^#/, '').split('/');
  const counts: Record<string, number> = {};
  if (view !== 'guide') return { leader: null, deck: counts };
  for (const part of (deck ?? '').split(',')) {
    const m = /^(\d+)x(.+)$/.exec(part);
    if (m) counts[m[2]!.toUpperCase()] = (counts[m[2]!.toUpperCase()] ?? 0) + Number(m[1]);
  }
  return { leader: leader ? decodeURIComponent(leader).toUpperCase() : null, deck: counts };
}

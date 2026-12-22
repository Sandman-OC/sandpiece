// The deck roulette: one bot level pilots both seats and the decks are what
// is tested. Each game pair is two of the picked decks drawn from the run's
// seed, and the results are read as a grid of each deck's record against
// each other, beside the real tournament record of their two Leaders.
import { createRandomAPI } from '@tcg/engine-core';
import { fieldMatchups } from '../field/matchups.ts';
import type { FieldMatchups } from '../field/types.ts';
import { wilson, type ArenaDeck, type ArenaGame } from './arena.ts';

/** The levels that may pilot the roulette; Pro takes hours a game. */
export const ROULETTE_LEVELS = ['medium', 'hard'] as const;
export type RouletteLevel = (typeof ROULETTE_LEVELS)[number];

/**
 * How many workers the page shares a roulette run out across: one per
 * processor the device reports, less one for the page, as pro's split
 * (botWorkerCount in src/bots/pool.ts), and no more than there are games.
 */
export function rouletteWorkerCount(processors: number, games: number): number {
  return Math.max(1, Math.min(games, Math.floor(processors) - 1));
}

function shuffled(n: number, seed: string): number[] {
  const random = createRandomAPI(seed);
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random.random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/**
 * One cycle of the roulette: every pair of the n decks once, in rounds of
 * pairs that share no deck (the circle method), over a seeded order of the
 * decks. After each round no deck has played two pairs more than another
 * (an odd count sits one deck out each round), and a full cycle plays each
 * pair once.
 */
function cycle(n: number, seed: string): [number, number][] {
  const order = shuffled(n, seed);
  // An odd count gets a bye, n, whose pair in each round is not played.
  const m = n % 2 === 0 ? n : n + 1;
  const ring = Array.from({ length: m }, (_, i) => i);
  const flips = createRandomAPI(`${seed}:flip`);
  const pairs: [number, number][] = [];
  for (let round = 0; round < m - 1; round++) {
    for (let i = 0; i < m / 2; i++) {
      const x = ring[i]!;
      const y = ring[m - 1 - i]!;
      if (x === n || y === n) continue;
      const pair: [number, number] = [order[x]!, order[y]!];
      if (flips.random() < 0.5) pair.reverse();
      pairs.push(pair);
    }
    // The first place stays put; the rest turn one place.
    ring.splice(1, 0, ring.pop()!);
  }
  return pairs;
}

const cycles = new Map<string, [number, number][]>();

/** The decks of roulette game pair `round`: two different picked decks, drawn from the seed. */
export function roulettePair(seed: string, round: number, decks: readonly ArenaDeck[]): [ArenaDeck, ArenaDeck] {
  const n = decks.length;
  if (n < 2) throw new Error('The roulette needs at least two decks.');
  const perCycle = (n * (n - 1)) / 2;
  const key = `${seed}:roulette:${n}:${Math.floor(round / perCycle)}`;
  let pairs = cycles.get(key);
  if (!pairs) {
    pairs = cycle(n, key);
    // One run walks one cycle at a time; older cycles are not asked again.
    if (cycles.size > 8) cycles.clear();
    cycles.set(key, pairs);
  }
  const [x, y] = pairs[round % perCycle]!;
  return [decks[x]!, decks[y]!];
}

/** Wins and losses with the share of decided games won and its 95% interval. */
export interface Score {
  wins: number;
  losses: number;
  /** Draws and games stopped at the move limit. */
  undecided: number;
  rate: number;
  interval: [number, number];
}

function record(wins: number, losses: number, undecided: number): Score {
  const decided = wins + losses;
  return { wins, losses, undecided, rate: decided === 0 ? 0 : wins / decided, interval: wilson(wins, decided) };
}

export interface DeckStanding extends Score {
  key: string;
  name: string;
  leader: string;
}

export interface RouletteGrid {
  /** Every picked deck, best overall rate first; decks with no decided game last. */
  ranking: DeckStanding[];
  /** cells[row][column]: the row deck's record against the column deck. */
  cells: Record<string, Record<string, Score>>;
}

/** Each deck's record against each other and overall, from the games played so far. */
export function rouletteGrid(games: readonly ArenaGame[], decks: readonly ArenaDeck[]): RouletteGrid {
  const counts = new Map<string, { wins: number; losses: number; undecided: number }>();
  const count = (row: string, column: string) => {
    const k = `${row}\n${column}`;
    let c = counts.get(k);
    if (!c) counts.set(k, (c = { wins: 0, losses: 0, undecided: 0 }));
    return c;
  };
  const totals = new Map(decks.map((d) => [d.key, { wins: 0, losses: 0, undecided: 0 }]));
  for (const g of games) {
    const { south, north } = g.deckKeys;
    if (south === north) continue;
    for (const [mine, theirs, seat] of [
      [south, north, 'south'],
      [north, south, 'north'],
    ] as const) {
      const cell = count(mine, theirs);
      const total = totals.get(mine);
      const field = g.winnerSeat === null ? 'undecided' : g.winnerSeat === seat ? 'wins' : 'losses';
      cell[field]++;
      if (total) total[field]++;
    }
  }
  const cells: RouletteGrid['cells'] = {};
  for (const row of decks) {
    cells[row.key] = {};
    for (const column of decks) {
      if (row.key === column.key) continue;
      const c = counts.get(`${row.key}\n${column.key}`);
      cells[row.key]![column.key] = record(c?.wins ?? 0, c?.losses ?? 0, c?.undecided ?? 0);
    }
  }
  const ranking = decks.map((d) => {
    const t = totals.get(d.key)!;
    return { key: d.key, name: d.name, leader: d.deck.leader, ...record(t.wins, t.losses, t.undecided) };
  });
  const decided = (s: DeckStanding) => s.wins + s.losses;
  ranking.sort((a, b) => Number(decided(b) > 0) - Number(decided(a) > 0) || b.rate - a.rate || decided(b) - decided(a) || (a.name < b.name ? -1 : 1));
  return { ranking, cells };
}

/** The real tournament record of Leader `a` against Leader `b`; null for a mirror or a pair never played. */
export function tournamentRecord(a: string, b: string, matchups: FieldMatchups = fieldMatchups): Score | null {
  if (a === b) return null;
  const [first, second] = a < b ? [a, b] : [b, a];
  const pair = matchups.pairs.find((p) => p.leaders[0] === first && p.leaders[1] === second);
  if (!pair) return null;
  const undecided = pair.ties + pair.doubleLosses;
  return a === first ? record(pair.wins, pair.losses, undecided) : record(pair.losses, pair.wins, undecided);
}

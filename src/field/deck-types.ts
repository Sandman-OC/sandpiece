// Deck types: one Leader's tournament lists grouped by how alike they are,
// so a deck can be called "the Streusen and Kaido build" rather than one of
// 66 lists. Lists are grouped by k-medoids on the copy differences between
// them, and a deck type's share of a game's opponent is the share of its
// lists among the Leader's, each weighed as Pro weighs them (explains() in
// src/bots/field.ts) by the copies seen so far.
import { explains } from '../bots/field.ts';
import { fieldLists } from './index.ts';
import type { FieldList } from './types.ts';

/** At most this many types a Leader. */
export const MAX_TYPES = 3;
/** A type holds at least this many lists, so a lone odd list is not a type. */
export const MIN_TYPE_LISTS = 5;

export interface DeckType {
  lists: readonly FieldList[];
  /** The list closest to all others of its type. */
  medoid: FieldList;
  /**
   * The one or two cards that most set the type apart from the Leader's
   * other lists, each with how many more copies its lists run on average.
   * Empty when the Leader has one type.
   */
  marks: { cardId: string; copies: number }[];
}

/** Copies that differ between two lists, card by card. */
export function listDistance(a: FieldList, b: FieldList): number {
  let d = 0;
  for (const [id, n] of Object.entries(a.cards)) d += Math.abs(n - (b.cards[id] ?? 0));
  for (const [id, n] of Object.entries(b.cards)) if (!(id in a.cards)) d += n;
  return d;
}

// The order lists arrive in (file names, refresh order) must not change the
// types, so they are sorted by their own content first; every later tie
// goes to the earlier list.
const listKey = (l: FieldList) => `${l.event.id} ${l.placing ?? '-'} ${JSON.stringify(l.cards)}`;

/** k-medoids from one starting list: the list farthest from every medoid so far is added until there are k. */
function cluster(dist: number[][], k: number, start: number): number[][] {
  const n = dist.length;
  const total = (i: number, group: readonly number[]) => group.reduce((s, j) => s + dist[i]![j]!, 0);
  const medoids = [start];
  while (medoids.length < k) {
    let far = -1;
    let farthest = -1;
    for (let i = 0; i < n; i++) {
      const d = Math.min(...medoids.map((m) => dist[i]![m]!));
      if (d > farthest) [far, farthest] = [i, d];
    }
    medoids.push(far);
  }
  const assign = () => {
    const groups = medoids.map(() => [] as number[]);
    for (let i = 0; i < n; i++) {
      let best = 0;
      for (let g = 1; g < medoids.length; g++) if (dist[i]![medoids[g]!]! < dist[i]![medoids[best]!]!) best = g;
      groups[best]!.push(i);
    }
    return groups;
  };
  // Assigning and re-centring can only lower the total distance, so it
  // settles; the cap is a guard against a cycle of equal totals.
  let groups = assign();
  for (let round = 0; round < 50; round++) {
    const next = groups.map((g, i) => (g.length ? g.reduce((best, j) => (total(j, g) < total(best, g) ? j : best), g[0]!) : medoids[i]!));
    if (next.every((m, i) => m === medoids[i])) break;
    medoids.splice(0, medoids.length, ...next);
    groups = assign();
  }
  return groups;
}

/**
 * The list k-medoids starts from: the Leader's best-placed list by share of
 * its event, as the gauntlet picks (src/arena/decks.ts), the larger event
 * and then the newer breaking a tie. One Leader's lists have no single best
 * grouping - other starts settle on other splits of about the same total
 * distance - so the start is fixed by a rule rather than by file order, and
 * the type holding the strongest result is always one of them.
 */
function startList(lists: readonly FieldList[]): number {
  const rank = (l: FieldList) => (l.placing ?? Infinity) / l.event.players;
  let best = 0;
  for (let i = 1; i < lists.length; i++) {
    const a = lists[i]!;
    const b = lists[best]!;
    if (rank(a) < rank(b) || (rank(a) === rank(b) && (a.event.players > b.event.players || (a.event.players === b.event.players && a.event.date > b.event.date)))) best = i;
  }
  return best;
}

/**
 * Groups one Leader's lists into up to MAX_TYPES deck types of at least
 * MIN_TYPE_LISTS lists each, largest first. A Leader with too few lists
 * for two such types has one.
 */
export function deckTypes(leaderLists: readonly FieldList[]): DeckType[] {
  const lists = [...leaderLists].sort((a, b) => (listKey(a) < listKey(b) ? -1 : listKey(a) > listKey(b) ? 1 : 0));
  if (!lists.length) return [];
  const dist = lists.map((a) => lists.map((b) => listDistance(a, b)));
  let groups = [lists.map((_, i) => i)];
  const start = startList(lists);
  for (let k = Math.min(MAX_TYPES, Math.floor(lists.length / MIN_TYPE_LISTS)); k > 1; k--) {
    const tried = cluster(dist, k, start);
    if (tried.every((g) => g.length >= MIN_TYPE_LISTS)) {
      groups = tried;
      break;
    }
  }
  groups.sort((a, b) => b.length - a.length || a[0]! - b[0]!);
  const ids = [...new Set(lists.flatMap((l) => Object.keys(l.cards)))].sort();
  const average = (group: readonly number[], id: string) => group.reduce((s, i) => s + (lists[i]!.cards[id] ?? 0), 0) / group.length;
  return groups.map((group) => {
    const medoid = group.reduce((best, i) => (group.reduce((s, j) => s + dist[i]![j]!, 0) < group.reduce((s, j) => s + dist[best]![j]!, 0) ? i : best), group[0]!);
    const rest = lists.map((_, i) => i).filter((i) => !group.includes(i));
    const marks = rest.length
      ? ids
          .map((cardId) => ({ cardId, copies: average(group, cardId) - average(rest, cardId) }))
          // The cards the type runs more of name it: "the Wang Zhi type" says
          // what to expect, where a card it lacks says only what not to.
          .filter((m) => m.copies > 0)
          .sort((a, b) => b.copies - a.copies || (a.cardId < b.cardId ? -1 : 1))
          .slice(0, 2)
      : [];
    return { lists: group.map((i) => lists[i]!), medoid: lists[medoid]!, marks };
  });
}

export interface TypeShares {
  /** Each type's share, in the order deckTypes() gave them; they sum to 1. */
  shares: number[];
  /**
   * True when no list of the Leader holds every copy seen: the deck is
   * something the saved field does not have, and the shares say only which
   * type it is least unlike.
   */
  fitsNoList: boolean;
}

const asIds = (list: FieldList) => Object.entries(list.cards).flatMap(([id, n]) => Array<string>(n).fill(id));

/** Each deck type's share of a Leader's opponent, from the copies of its cards seen so far. */
export function typeShares(types: readonly DeckType[], seen: ReadonlyMap<string, number>): TypeShares {
  const logs = types.map((t) => t.lists.map((l) => explains(asIds(l), seen)));
  const top = Math.max(...logs.flat());
  const weights = logs.map((ls) => ls.reduce((s, l) => s + Math.exp(l - top), 0));
  const sum = weights.reduce((a, b) => a + b, 0);
  const fitsNoList = !types.some((t) => t.lists.some((l) => [...seen].every(([id, n]) => (l.cards[id] ?? 0) >= n)));
  return { shares: weights.map((w) => w / sum), fitsNoList };
}

const savedTypes = new Map<string, DeckType[]>();
/** The deck types of a Leader's lists in the saved field, as deckTypes() gives them; empty for a Leader with none. */
export function savedDeckTypes(leaderId: string): DeckType[] {
  let types = savedTypes.get(leaderId);
  if (!types) {
    types = deckTypes(fieldLists.filter((l) => l.leader === leaderId));
    savedTypes.set(leaderId, types);
  }
  return types;
}

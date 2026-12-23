// What Pro knows of the field: the deck lists published at recent
// tournaments (src/field/), as a top player knows the lists their opponent's
// Leader is played with. A guess at the other player's hidden cards picks
// one of their Leader's lists, each list as likely as its share of those
// lists times how well it explains the cards the seat has seen of theirs,
// and deals the hidden cards from it (sample.ts).
import { fieldLists } from '../field/index.ts';
import type { FieldList } from '../field/types.ts';

/** A Leader's lists, each as its 50 main-deck card numbers. */
export type Field = ReadonlyMap<string, readonly (readonly string[])[]>;

// Which saved list each of a field's card arrays was made from, so a guess's
// list can be named by its deck type.
const sources = new WeakMap<readonly string[], FieldList>();

/** The list a field's card array was made from. */
export function listSource(main: readonly string[]): FieldList | undefined {
  return sources.get(main);
}

export function buildField(lists: readonly FieldList[]): Field {
  const field = new Map<string, string[][]>();
  for (const list of lists) {
    const main = Object.entries(list.cards).flatMap(([id, n]) => Array<string>(n).fill(id));
    sources.set(main, list);
    field.set(list.leader, [...(field.get(list.leader) ?? []), main]);
  }
  return field;
}

let tournamentField: Field | null = null;
/** Every list in the saved snapshot. */
export function savedField(): Field {
  return (tournamentField ??= buildField(fieldLists));
}

// How likely a list holds a copy it does not list: lists of one Leader
// differ by a few tech cards, so a card outside a list makes the list less
// likely, not impossible.
const OFF_LIST = 0.05;

/**
 * Each copy seen of a card weighs a list by the copies it still holds,
 * as drawing without replacement does: a list running 4 explains a second
 * copy seen better than a list running 2. Returned as a log, since a long
 * game's product would underflow.
 */
export function explains(list: readonly string[], seen: ReadonlyMap<string, number>): number {
  const copies = new Map<string, number>();
  for (const id of list) copies.set(id, (copies.get(id) ?? 0) + 1);
  let log = 0;
  for (const [id, n] of seen) {
    const held = copies.get(id) ?? 0;
    for (let i = 0; i < n; i++) log += Math.log(Math.max(held - i, OFF_LIST));
  }
  return log;
}

/**
 * One of the Leader's lists, drawn with weight for its share times how well
 * it explains the copies seen; null when the field holds none for the Leader.
 */
export function pickList(
  field: Field,
  leaderId: string,
  seen: ReadonlyMap<string, number>,
  random: () => number,
): readonly string[] | null {
  const lists = field.get(leaderId);
  if (!lists?.length) return null;
  // Every list is one player's choice, so each list's share is the same and
  // only how well it explains the cards seen sets its weight.
  const logs = lists.map((list) => explains(list, seen));
  const top = Math.max(...logs);
  const weights = logs.map((l) => Math.exp(l - top));
  let pick = random() * weights.reduce((a, b) => a + b, 0);
  for (const [i, w] of weights.entries()) {
    pick -= w;
    if (pick < 0) return lists[i]!;
  }
  return lists[lists.length - 1]!;
}

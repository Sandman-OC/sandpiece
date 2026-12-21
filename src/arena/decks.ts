// The decks arena games are dealt from: TCG Engines' six ready-made decks,
// one per colour, then every mod's decks. The tournament lists of the saved
// field (src/field/) are decks too, and the gauntlet is one list for each of
// the field's most played Leaders.
import { deckFor, READY_DECKS } from '../game/decks.ts';
import { cards as pool } from '../catalog/pool.ts';
import { fieldLists, fieldMeta } from '../field/index.ts';
import type { FieldList } from '../field/types.ts';
import type { LoadedDeck } from '../mods/loader.ts';
import type { ArenaDeck } from './arena.ts';

/** How many of the most played Leaders the gauntlet holds. */
export const GAUNTLET_SIZE = 8;

export function arenaDecks(modDecks: readonly LoadedDeck[] = []): ArenaDeck[] {
  return [
    ...READY_DECKS.map((d) => ({ key: `ready/${d.id}`, name: d.name, deck: deckFor({ kind: 'ready', id: d.id }, d.id) })),
    ...modDecks.map((d) => ({ key: d.key, name: d.name, deck: { leader: d.leader, main: [...d.main] } })),
  ];
}

const leaderName = (id: string) => pool.find((c) => c.id === id)?.name ?? id;

function listDeck(key: string, list: FieldList): ArenaDeck {
  const placed = list.placing === null ? 'dropped' : `#${list.placing} of ${list.event.players}`;
  return {
    key,
    name: `${leaderName(list.leader)} ${list.leader} (${placed}, ${list.event.date})`,
    deck: { leader: list.leader, main: Object.entries(list.cards).flatMap(([id, n]) => Array<string>(n).fill(id)) },
  };
}

/** Every saved tournament list, keyed field/<Leader>/<n>, newest first for each Leader. */
export function fieldDecks(lists: readonly FieldList[] = fieldLists): ArenaDeck[] {
  const counts = new Map<string, number>();
  return lists.map((list) => {
    const n = (counts.get(list.leader) ?? 0) + 1;
    counts.set(list.leader, n);
    return listDeck(`field/${list.leader}/${n}`, list);
  });
}

/**
 * The gauntlet: for each of the most played Leaders that has a saved list,
 * its best-placed list by share of its event's field (2nd of 100 above 1st
 * of 8), the larger event and then the newer breaking a tie.
 */
export function gauntletDecks(lists: readonly FieldList[] = fieldLists, size = GAUNTLET_SIZE): ArenaDeck[] {
  const rank = (l: FieldList) => (l.placing ?? Infinity) / l.event.players;
  const decks: ArenaDeck[] = [];
  for (const { leader } of fieldMeta.leaders) {
    if (decks.length >= size) break;
    const best = lists
      .filter((l) => l.leader === leader)
      .sort((a, b) => rank(a) - rank(b) || b.event.players - a.event.players || (a.event.date < b.event.date ? 1 : -1))[0];
    if (best) decks.push(listDeck(`gauntlet/${leader}`, best));
  }
  return decks;
}

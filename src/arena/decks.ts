// The decks arena games are dealt from: TCG Engines' six ready-made decks,
// one per colour, then every mod's decks.
import { deckFor, READY_DECKS } from '../game/decks.ts';
import type { LoadedDeck } from '../mods/loader.ts';
import type { ArenaDeck } from './arena.ts';

export function arenaDecks(modDecks: readonly LoadedDeck[] = []): ArenaDeck[] {
  return [
    ...READY_DECKS.map((d) => ({ key: `ready/${d.id}`, name: d.name, deck: deckFor({ kind: 'ready', id: d.id }, d.id) })),
    ...modDecks.map((d) => ({ key: d.key, name: d.name, deck: { leader: d.leader, main: [...d.main] } })),
  ];
}

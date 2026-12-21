// Printings the official card list has for cards the pool holds, that the
// pool's own printings lack: older parallels, promotion arts such as
// Tournament Pack prizes, and printings in other products. TCG Engines lists
// only some of each card's printings, so the catalog adds the rest from the
// official list that npm run fetch:official saves in .cache/.
//
// They are read when the app builds rather than written to a file, as
// src/sets/reprints.ts is: there are hundreds, and a committed file naming
// that many cards is a copied card list (scripts/check-card-content.ts).
import type { OPCard } from '@tcg/op-types';
import type { OfficialCard, OfficialCards } from '../sets/official-cards.ts';
import { SETS } from './sets.ts';

export interface OfficialPrinting {
  /** The printing's id as the official list writes it: ST01-007_p2. */
  id: string;
  /** The card it is a printing of: ST01-007. */
  cardId: string;
  /** The set it came out in: the listed product's, P for a promotion card, else the card's own. */
  setId: string;
  rarity: string;
  /** The product it came from when its set does not say: "Tournament Pack Vol.3". */
  variant: string;
}

function setsBySeries(): Map<number, string> {
  const bySeries = new Map<number, string>();
  for (const set of SETS) for (const p of set.products) if (p.seriesId !== undefined) bySeries.set(p.seriesId, set.id);
  return bySeries;
}

function rarity(printed: string): string {
  // The list prints SP CARD and PR where the engine writes SP and P.
  return ({ 'SP CARD': 'SP', PR: 'P' } as Record<string, string>)[printed] ?? printed;
}

/** Printings by card id, in id order, of every listed printing the cards lack. */
export function officialPrintings(cards: readonly OPCard[], list: OfficialCards | null): Map<string, OfficialPrinting[]> {
  const byCard = new Map<string, OPCard>(cards.map((c) => [c.id, c]));
  const known = new Set(cards.flatMap((c) => c.printings.map((p) => p.id)));
  const bySeries = setsBySeries();
  // A printing listed twice (OP07-091_p1, in other products and promotion
  // cards) takes the listing that names its set.
  const listed = new Map<string, { card: OfficialCard; setId: string | undefined }>();
  for (const [series, entries] of Object.entries(list?.series ?? {})) {
    const setId = bySeries.get(Number(series));
    for (const card of entries) {
      if (card.id === card.cardId || known.has(card.id) || !byCard.has(card.cardId)) continue;
      if (!listed.has(card.id) || (setId && !listed.get(card.id)!.setId)) listed.set(card.id, { card, setId });
    }
  }
  const added = new Map<string, OfficialPrinting[]>();
  for (const [id, { card, setId }] of [...listed].sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))) {
    const own = byCard.get(card.cardId)!.setId;
    const namedBySet = setId !== undefined && setId !== 'P';
    const variant = namedBySet || !card.obtainedFrom ? (/_r\d/.test(id) ? 'Reprint' : 'Alternate Art') : card.obtainedFrom;
    const printings = added.get(card.cardId) ?? [];
    printings.push({ id, cardId: card.cardId, setId: setId ?? own, rarity: rarity(card.rarity), variant });
    added.set(card.cardId, printings);
  }
  return added;
}

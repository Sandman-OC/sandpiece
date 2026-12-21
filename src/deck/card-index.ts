// Finds a catalog card by its number or by any of its printings' ids, so a
// list naming an alternate art (OP01-016_p1) lands on its card (OP01-016).
import type { CatalogCard } from '../catalog/catalog.ts';

export interface CardIndex {
  get(id: string): CatalogCard | undefined;
}

export function indexCards(catalog: readonly CatalogCard[]): CardIndex {
  const byId = new Map<string, CatalogCard>();
  for (const card of catalog) {
    for (const printing of card.printings) {
      if (!byId.has(printing.id.toUpperCase())) byId.set(printing.id.toUpperCase(), card);
    }
  }
  // A card's own number wins over another card's printing of the same id.
  for (const card of catalog) byId.set(card.id.toUpperCase(), card);
  return { get: (id) => byId.get(id.trim().toUpperCase()) };
}

// The catalog as the app sees it. Block icons come from the official card
// list when `npm run fetch:official` has saved it under .cache/; without it
// the catalog still builds, with block icons left empty. Node scripts build
// it with buildCatalog, as import.meta.glob exists only under Vite.
import { buildCatalog, type CatalogCard } from './catalog.ts';
import type { OfficialCardList } from './official.ts';
import type { OfficialCards } from '../sets/official-cards.ts';
import { cards } from './pool.ts';

export { cards, countByType, type CardType } from './pool.ts';

const fetched = import.meta.glob<OfficialCardList>('/.cache/official-cardlist.json', {
  eager: true,
  import: 'default',
});

// The printed text of cards newer than the engine pin, from the same fetch.
const fetchedText = import.meta.glob<OfficialCards>('/.cache/official-cards.json', { eager: true, import: 'default' });

export const catalog: readonly CatalogCard[] = buildCatalog(
  cards,
  Object.values(fetched)[0] ?? null,
  Object.values(fetchedText)[0] ?? null,
);

// Lists the cards whose printed text the engine does not run: text present,
// no structured effect. Cards the engine gives the placeholder text "NULL"
// or "-" have no effect at all and are counted separately. Cards newer than
// the engine pin keep no text, so they are checked against the official card
// list's text when npm run fetch:official has saved it.
//
//   npm run list:effect-gaps
import { existsSync, readFileSync } from 'node:fs';
import { buildCatalog, effectGaps, hasStructuredEffect } from '../src/catalog/catalog.ts';
import { cards, engineCards } from '../src/catalog/pool.ts';
import { newCards } from '../src/sets/index.ts';
import type { OfficialCards } from '../src/sets/official-cards.ts';

const gaps = effectGaps(engineCards);
const placeholder = engineCards.filter((c) => {
  const text = (c.i18n.en.effect ?? c.effect ?? '').trim();
  return (text === 'NULL' || text === '-') && !hasStructuredEffect(c);
});
console.log(`${gaps.length} card(s) with effect text but no structured effect:`);
for (const card of gaps) console.log(`  ${card.id}  ${card.cardType}  ${card.i18n.en.name}`);
console.log(`${placeholder.length} more have only the placeholder text "NULL" or "-" and no effect:`);
console.log(`  ${placeholder.map((c) => c.id).join(' ')}`);

const CACHE = '.cache/official-cards.json';
if (!existsSync(CACHE)) {
  console.log(`${newCards.length} card(s) newer than the engine pin not checked: run npm run fetch:official for their text.`);
} else {
  const official = JSON.parse(readFileSync(CACHE, 'utf8')) as OfficialCards;
  const newIds = new Set(newCards.map((c) => c.id));
  const newGaps = buildCatalog(cards, null, official).filter(
    (c) => newIds.has(c.id) && (c.effectText !== null || c.triggerText !== null) && !c.structuredEffect,
  );
  console.log(`${newGaps.length} of ${newCards.length} card(s) newer than the engine pin have printed text but no structured effect:`);
  for (const card of newGaps) console.log(`  ${card.id}  ${card.type}  ${card.name}`);
}

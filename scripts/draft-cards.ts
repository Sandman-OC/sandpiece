// Drafts a definition file for each card the official card list has and the
// pinned engine lacks, the way TCG Engines adds a set: its parser reads the
// printed text into the engine's effect format. A person then checks each
// drafted effect against the card and writes its test (see the README).
//
//   npm run draft:cards                  every missing card, keeping files already there
//   npm run draft:cards -- --set OP19    one set
//   npm run draft:cards -- --force       redraft files already there
//
// Reads .cache/official-cards.json (npm run fetch:official). Writes
// src/sets/cards/<set>/<card>.ts, src/sets/cards/index.ts and, for cards the
// engine holds that came out again in a newer product, src/sets/reprints.ts.
// The files hold no card text: only the printed numbers, types, set codes and
// the structured effect.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { allCards } from '@tcg/op-cards';
import { buildCardEffects, normalize, type RawOPCard } from '@tcg/op-card-parser';
import type { OPCard, OPRarity } from '@tcg/op-types';
import { SETS } from '../src/catalog/sets.ts';
import type { NewCardDefinition, Reprint } from '../src/sets/define.ts';
import type { OfficialCard, OfficialCards } from '../src/sets/official-cards.ts';

const CACHE = '.cache/official-cards.json';
export const CARDS_DIR = 'src/sets/cards';

/** The printed text as the engine's parser reads it: effect, then the [Trigger] line. */
export function printedText(card: Pick<OfficialCard, 'effect' | 'trigger'>): string {
  return [card.effect, card.trigger].filter(Boolean).join('\n');
}

function rawCard(card: OfficialCard): RawOPCard {
  const setId = card.cardId.replace(/-.*$/, '');
  return {
    card_name: card.name,
    set_name: card.obtainedFrom,
    card_text: printedText(card),
    set_id: setId,
    rarity: card.rarity,
    card_set_id: card.cardId,
    card_color: card.colors.join('/'),
    card_type: card.category,
    life: card.life === null ? null : String(card.life),
    card_cost: card.cost === null ? null : String(card.cost),
    card_power: card.power === null ? null : String(card.power),
    sub_types: card.types.join('/'),
    counter_amount: card.counter,
    attribute: card.attributes.length > 0 ? card.attributes.join('/') : null,
    card_image_id: card.id,
    card_image: card.imageUrl,
    inventory_price: 0,
    market_price: 0,
  };
}

export interface Draft {
  definition: NewCardDefinition;
  /** The card has printed text the parser read nothing from. */
  unparsed: boolean;
}

/** A printing as listed, with the set of the product it was listed under, when the list names one. */
export interface ListedPrinting extends OfficialCard {
  listedSetId?: string;
}

/** One card's definition from its printings on the official list, base printing first. */
export function draftCard(printings: readonly ListedPrinting[]): Draft {
  const base = printings.find((p) => p.id === p.cardId) ?? printings[0]!;
  const card: OPCard = normalize(rawCard(base));
  const text = printedText(base);
  const effects = text ? (buildCardEffects(text) ?? card.effects) : undefined;
  const definition: NewCardDefinition = {
    id: card.id,
    name: card.name,
    cardType: card.cardType as NewCardDefinition['cardType'],
    color: card.color,
    rarity: card.rarity,
    setId: card.setId,
    ...('cost' in card && { cost: card.cost }),
    ...('power' in card && card.power !== undefined && { power: card.power }),
    ...('counter' in card && card.counter !== undefined && { counter: card.counter }),
    ...(card.cardType === 'leader' && { life: card.life }),
    ...(card.attribute !== undefined && { attribute: card.attribute }),
    ...(card.traits && { traits: card.traits }),
    ...(card.alternateNames && { alternateNames: card.alternateNames }),
    ...(base.trigger && { hasTrigger: true as const }),
    printings: printings.map((p) => ({
      id: p.id,
      rarity: rarity(p.rarity),
      ...(p.listedSetId && p.listedSetId !== card.setId && { setId: p.listedSetId }),
    })),
    ...(effects && { effects }),
  };
  return { definition, unparsed: Boolean(text) && !effects?.effects?.length && !effects?.permanentEffects?.length && !effects?.replacementEffects?.length && !effects?.keywords?.length };
}

function rarity(printed: string): OPRarity {
  // The list prints SP CARD and PR where the engine writes SP and P.
  return ({ 'SP CARD': 'SP', PR: 'P' }[printed] ?? printed) as OPRarity;
}

/** The set each official series lists, by series number. */
function setsBySeries(): Map<number, string> {
  const bySeries = new Map<number, string>();
  for (const set of SETS) for (const p of set.products) if (p.seriesId !== undefined) bySeries.set(p.seriesId, set.id);
  return bySeries;
}

export function renderReprints(reprints: readonly Reprint[]): string {
  return [
    '// Printings of cards the pinned engine holds that came out again in a newer',
    '// product, written by scripts/draft-cards.ts from the official card list.',
    "import type { Reprint } from './define.ts';",
    '',
    'export const reprints: readonly Reprint[] = [',
    ...reprints.map((r) => `  { cardId: '${r.cardId}', printing: '${r.printing}', setId: '${r.setId}', rarity: '${r.rarity}' },`),
    '];',
    '',
  ].join('\n');
}

export function setFolder(cardId: string): string {
  return cardId.replace(/-.*$/, '').toLowerCase();
}

export function fileFor(cardId: string): string {
  return join(CARDS_DIR, setFolder(cardId), `${cardId.toLowerCase()}.ts`);
}

/** TypeScript source of one definition file. */
export function renderDefinition(def: NewCardDefinition): string {
  const body = JSON.stringify(def, null, 2).replace(/^(\s*)"([A-Za-z_$][\w$]*)":/gm, '$1$2:');
  return [
    `// ${def.id}, drafted from the official card list by scripts/draft-cards.ts.`,
    "import type { NewCardDefinition } from '../../define.ts';",
    '',
    `export default ${body} satisfies NewCardDefinition;`,
    '',
  ].join('\n');
}

/** The index of every definition file, by module path only. */
export function renderIndex(files: readonly string[]): string {
  const names = files.map((f, i) => ({ path: `./${f.replace(/\\/g, '/')}`, name: `card${i}` }));
  return [
    '// Every card definition under this folder, written by scripts/draft-cards.ts.',
    "import type { NewCardDefinition } from '../define.ts';",
    ...names.map((n) => `import ${n.name} from '${n.path}';`),
    '',
    'export const definitions: readonly NewCardDefinition[] = [',
    ...names.map((n) => `  ${n.name},`),
    '];',
    '',
  ].join('\n');
}

function definitionFiles(): string[] {
  if (!existsSync(CARDS_DIR)) return [];
  const files: string[] = [];
  for (const folder of readdirSync(CARDS_DIR, { withFileTypes: true })) {
    if (!folder.isDirectory()) continue;
    for (const file of readdirSync(join(CARDS_DIR, folder.name))) {
      if (file.endsWith('.ts') && !file.endsWith('.test.ts')) files.push(`${folder.name}/${file}`);
    }
  }
  return files.sort();
}

function main(): number {
  if (!existsSync(CACHE)) {
    console.error(`draft-cards: ${CACHE} is missing; run npm run fetch:official first.`);
    return 2;
  }
  const args = process.argv.slice(2);
  const only = args.includes('--set') ? args[args.indexOf('--set') + 1]?.toUpperCase() : undefined;
  const force = args.includes('--force');
  const official = JSON.parse(readFileSync(CACHE, 'utf8')) as OfficialCards;
  const known = new Set(allCards.flatMap((c) => [c.id, ...c.printings.map((p) => p.id)]));
  const bySeries = setsBySeries();
  // Sets the engine has no cards of are the ones released after the pin.
  const engineSets = new Set(allCards.map((c) => c.setId));
  const listed: ListedPrinting[] = Object.entries(official.series).flatMap(([series, cards]) => {
    const listedSetId = bySeries.get(Number(series));
    return cards.map((card) => ({ ...card, ...(listedSetId && { listedSetId }) }));
  });
  const reprints: Reprint[] = listed
    .filter((p) => known.has(p.cardId) && !known.has(p.id) && p.listedSetId && !engineSets.has(p.listedSetId))
    .map((p) => ({ cardId: p.cardId, printing: p.id, setId: p.listedSetId!, rarity: rarity(p.rarity) }))
    .sort((a, b) => a.printing.localeCompare(b.printing));
  const byCard = new Map<string, ListedPrinting[]>();
  for (const card of listed) {
    if (known.has(card.cardId)) continue;
    if (only && setFolder(card.cardId).toUpperCase() !== only) continue;
    const printings = byCard.get(card.cardId) ?? [];
    if (!printings.some((p) => p.id === card.id)) printings.push(card);
    byCard.set(card.cardId, printings);
  }
  let written = 0;
  const unparsed: string[] = [];
  for (const [cardId, printings] of [...byCard].sort(([a], [b]) => a.localeCompare(b))) {
    const file = fileFor(cardId);
    if (existsSync(file) && !force) continue;
    const draft = draftCard(printings.sort((a, b) => a.id.localeCompare(b.id)));
    if (draft.unparsed) unparsed.push(cardId);
    mkdirSync(join(CARDS_DIR, setFolder(cardId)), { recursive: true });
    writeFileSync(file, renderDefinition(draft.definition));
    written++;
  }
  writeFileSync(join(CARDS_DIR, 'index.ts'), renderIndex(definitionFiles()));
  if (!only) writeFileSync('src/sets/reprints.ts', renderReprints(reprints));
  console.log(`drafted ${written} card(s); ${byCard.size - written} already had a file.`);
  if (!only) console.log(`${reprints.length} later printing(s) of cards the engine holds written to src/sets/reprints.ts.`);
  if (unparsed.length > 0) {
    console.log(`${unparsed.length} drafted card(s) have printed text the parser read nothing from; write their effects by hand:`);
    console.log(`  ${unparsed.join(' ')}`);
  }
  return 0;
}

if (import.meta.main) process.exitCode = main();

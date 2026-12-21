// Sandpiece's card catalog: one record per card in the pinned engine's pool,
// with its printed data, set and release date, block icon and ban status.
// Built when the app or a script loads, from the submodule's cards, the
// official product list in sets.ts, the ban list in banlist.ts and, when it
// has been fetched, the official card list's block icons and the printings
// the engine lacks (official-printings.ts).
import type { OPCard } from '@tcg/op-types';
import { BANNED, BANNED_PAIRS } from './banlist.ts';
import type { OfficialCardList, OfficialEntry } from './official.ts';
import { cardImageUrl, TRIGGER_MARKER } from '../sets/define.ts';
import type { OfficialCard, OfficialCards } from '../sets/official-cards.ts';
import { officialPrintings } from './official-printings.ts';
import { setById, type CardSet } from './sets.ts';

export interface CatalogPrinting {
  id: string;
  /** Set the printing comes from, e.g. OP05 for a reprint in OP-05. */
  setId: string;
  rarity: string;
  /** e.g. "Alternate Art", "SPR", "Reprint"; null for the base printing. */
  variant: string | null;
  imageUrl: string;
  /** The official card list's image, for printings it lists. */
  officialImageUrl: string | null;
  block: string | null;
}

export interface CatalogCard {
  id: string;
  name: string;
  type: OPCard['cardType'];
  colors: string[];
  cost: number | null;
  power: number | null;
  counter: number | null;
  life: number | null;
  attributes: string[];
  /** The card's types (traits), e.g. Straw Hat Crew. */
  types: string[];
  effectText: string | null;
  triggerText: string | null;
  /** Whether TCG Engines runs the card's effect from structured data. */
  structuredEffect: boolean;
  setId: string;
  setCode: string;
  setName: string;
  rarity: string;
  releaseDate: string | null;
  /** Block icon of the base printing: "1" to "5" or "X"; null when unknown. */
  block: string | null;
  imageUrl: string;
  /** Every printing, base first; the rest are alternate arts and reprints. */
  printings: CatalogPrinting[];
  banned: { since: string | null; source: string } | null;
  /** Cards this one may not share a deck with. */
  bannedWith: string[];
}

// TCG Engines writes these where a card has no effect text at all.
const NO_TEXT = new Set(['', '-', 'NULL']);

function text(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return NO_TEXT.has(trimmed) ? null : trimmed;
}

/** Splits printed text into the effect and the [Trigger] part, where the engine keeps them together. */
export function splitTrigger(card: OPCard): { effect: string | null; trigger: string | null } {
  const full = text(card.i18n.en.effect ?? card.effect);
  const field = 'trigger' in card ? text(card.trigger) : null;
  if (field) return { effect: full, trigger: field };
  if (!full) return { effect: null, trigger: null };
  const at = full.indexOf('[Trigger]');
  if (at < 0) return { effect: full, trigger: null };
  return { effect: text(full.slice(0, at)), trigger: text(full.slice(at + '[Trigger]'.length)) };
}

export function hasStructuredEffect(card: OPCard): boolean {
  const effects = card.effects;
  if (!effects) return false;
  return Object.values(effects).some((v) => (Array.isArray(v) ? v.length > 0 : v != null));
}

/** Cards whose printed text the engine does not run: text present, no structured effect. */
export function effectGaps(cards: readonly OPCard[]): OPCard[] {
  return cards.filter((c) => {
    const { effect, trigger } = splitTrigger(c);
    return (effect !== null || trigger !== null) && !hasStructuredEffect(c);
  });
}

function asList<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

interface BlockIndex {
  /** Entries by printing id, with the series each was listed in. */
  byId: Map<string, { series: number; entry: OfficialEntry }[]>;
}

function indexOfficial(list: OfficialCardList | null): BlockIndex {
  const byId = new Map<string, { series: number; entry: OfficialEntry }[]>();
  for (const [series, entries] of Object.entries(list?.series ?? {})) {
    for (const entry of entries) {
      const found = byId.get(entry.id) ?? [];
      found.push({ series: Number(series), entry });
      byId.set(entry.id, found);
    }
  }
  return { byId };
}

/** The official listing of a printing, preferring its own set's series over a reprint's. */
function officialListing(index: BlockIndex, printingId: string, set: CardSet | undefined) {
  const found = index.byId.get(printingId) ?? [];
  const own = new Set(set?.products.map((p) => p.seriesId) ?? []);
  return found.find((f) => own.has(f.series)) ?? found[0];
}

function releaseDate(set: CardSet | undefined, listedIn: number | undefined): string | null {
  if (!set) return null;
  const product = set.products.find((p) => p.seriesId === listedIn);
  return product?.releaseDate ?? set.releaseDate;
}

const OFFICIAL_IMAGES = 'https://en.onepiece-cardgame.com/images/cardlist/card/';

/**
 * The printed text of a card newer than the engine pin, which keeps none: the
 * official card list's, when it has been fetched, else none.
 */
function officialText(card: OPCard, texts: ReadonlyMap<string, OfficialCard>) {
  const listed = texts.get(card.id);
  if (!listed) return { effect: null, trigger: null };
  return { effect: listed.effect, trigger: text(listed.trigger?.replace(/^\[Trigger\]/, '')) };
}

function keepsNoText(card: OPCard): boolean {
  const trigger = 'trigger' in card ? card.trigger : undefined;
  return card.effect === undefined && card.i18n.en.effect === undefined && (trigger === undefined || trigger === TRIGGER_MARKER);
}

export function buildCatalog(
  cards: readonly OPCard[],
  officialList: OfficialCardList | null = null,
  officialCards: OfficialCards | null = null,
): CatalogCard[] {
  const index = indexOfficial(officialList);
  const texts = new Map(Object.values(officialCards?.series ?? {}).flat().map((c) => [c.id, c]));
  const bans = new Map(BANNED.map((b) => [b.cardId, b]));
  const added = officialPrintings(cards, officialCards);
  const official = (printingId: string, set: CardSet | undefined) => {
    const listing = officialListing(index, printingId, set);
    return {
      officialImageUrl: listing ? `${OFFICIAL_IMAGES}${printingId}.png` : null,
      block: listing?.entry.block ?? null,
    };
  };
  return cards.map((card) => {
    const set = setById(card.setId);
    const { effect, trigger } = keepsNoText(card) ? officialText(card, texts) : splitTrigger(card);
    const base = officialListing(index, card.id, set);
    const ban = bans.get(card.id);
    const printings: CatalogPrinting[] = card.printings.map((p) => ({
      id: p.id,
      setId: p.setCode,
      rarity: p.rarity,
      variant: p.label?.match(/\(([^)]+)\)$/)?.[1] ?? (p.id === card.id ? null : 'Alternate Art'),
      imageUrl: p.imageUrl,
      ...official(p.id, setById(p.setCode)),
    }));
    for (const p of added.get(card.id) ?? []) {
      printings.push({ id: p.id, setId: p.setId, rarity: p.rarity, variant: p.variant, imageUrl: cardImageUrl(p.id), ...official(p.id, setById(p.setId)) });
    }
    return {
      id: card.id,
      name: card.i18n.en.name ?? card.name,
      type: card.cardType,
      colors: [...card.color],
      cost: 'cost' in card ? card.cost : null,
      power: 'power' in card ? (card.power ?? null) : null,
      counter: 'counter' in card ? (card.counter ?? null) : null,
      life: card.cardType === 'leader' ? card.life : null,
      attributes: asList(card.attribute),
      types: [...(card.traits ?? [])],
      effectText: effect,
      triggerText: trigger,
      structuredEffect: hasStructuredEffect(card),
      setId: card.setId,
      setCode: set?.code ?? card.setId,
      setName: set?.name ?? card.setId,
      rarity: card.rarity,
      releaseDate: releaseDate(set, base?.series),
      block: base?.entry.block ?? null,
      imageUrl: card.i18n.en.imageUrl ?? card.printings[0]?.imageUrl ?? '',
      printings,
      banned: ban ? { since: ban.since, source: ban.source } : null,
      bannedWith: BANNED_PAIRS.filter((p) => p.cards.includes(card.id)).map((p) =>
        p.cards[0] === card.id ? p.cards[1] : p.cards[0],
      ),
    };
  });
}

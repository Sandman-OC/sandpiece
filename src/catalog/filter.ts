// The card browser's search and filters over the catalog. Every filter left
// empty lets every card through; filled ones must all match.
import type { CatalogCard } from './catalog.ts';
import { allowedIn, cardBlock, today } from './regulation.ts';
import { releaseRank } from './sets.ts';

export interface Range {
  min: number | null;
  max: number | null;
}

export interface CardFilters {
  /** Words that must each appear in the card's number, name, types or text. */
  text: string;
  /** Any of these colours. */
  colors: string[];
  /** Any of these card types: leader, character, event, stage. */
  cardTypes: string[];
  setId: string;
  cost: Range;
  power: Range;
  /** A counter value, or "none" for cards without one. */
  counter: string;
  attribute: string;
  /** One of the card's types, such as Straw Hat Crew; matched in part. */
  trait: string;
  rarity: string;
  /**
   * Released from / to these sets, by set id (OP05), in the order of
   * SETS_BY_RELEASE, both ends included. Promotion cards have no place in it.
   */
  releasedFrom: string;
  releasedTo: string;
  /** A Block Number from regulation.ts: "1" to "6" or "X". */
  block: string;
  /** "allowed" or "not-allowed" in Standard on the day it is checked. */
  standard: string;
}

export const NO_FILTERS: CardFilters = {
  text: '',
  colors: [],
  cardTypes: [],
  setId: '',
  cost: { min: null, max: null },
  power: { min: null, max: null },
  counter: '',
  attribute: '',
  trait: '',
  rarity: '',
  releasedFrom: '',
  releasedTo: '',
  block: '',
  standard: '',
};

function inRange(value: number | null, range: Range): boolean {
  if (range.min === null && range.max === null) return true;
  if (value === null) return false;
  return (range.min === null || value >= range.min) && (range.max === null || value <= range.max);
}

function searchText(card: CatalogCard): string {
  return [card.id, card.name, ...card.types, card.effectText ?? '', card.triggerText ?? ''].join(' ').toLowerCase();
}

const searchCache = new WeakMap<CatalogCard, string>();

export function matches(card: CatalogCard, f: CardFilters, date: string = today()): boolean {
  if (f.colors.length && !card.colors.some((c) => f.colors.includes(c))) return false;
  if (f.cardTypes.length && !f.cardTypes.includes(card.type)) return false;
  if (f.setId && card.setId !== f.setId) return false;
  if (!inRange(card.cost, f.cost) || !inRange(card.power, f.power)) return false;
  if (f.counter === 'none' ? card.counter : f.counter && card.counter !== Number(f.counter)) return false;
  if (f.attribute && !card.attributes.includes(f.attribute)) return false;
  if (f.trait) {
    const want = f.trait.toLowerCase();
    if (!card.types.some((t) => t.toLowerCase().includes(want))) return false;
  }
  if (f.rarity && card.rarity !== f.rarity) return false;
  if (f.releasedFrom || f.releasedTo) {
    const at = releaseRank(card.setId);
    if (at < 0) return false;
    if (f.releasedFrom && at < releaseRank(f.releasedFrom)) return false;
    if (f.releasedTo && at > releaseRank(f.releasedTo)) return false;
  }
  if (f.block && cardBlock(card) !== f.block) return false;
  if (f.standard && allowedIn('standard', cardBlock(card), date).allowed !== (f.standard === 'allowed')) return false;
  const words = f.text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length) {
    let haystack = searchCache.get(card);
    if (haystack === undefined) searchCache.set(card, (haystack = searchText(card)));
    if (!words.every((w) => haystack.includes(w))) return false;
  }
  return true;
}

export function filterCards(cards: readonly CatalogCard[], f: CardFilters, date: string = today()): CatalogCard[] {
  return cards.filter((c) => matches(c, f, date));
}

/** The values a filter can take, read from the cards themselves, sorted. */
export function filterOptions(cards: readonly CatalogCard[]) {
  const collect = (pick: (c: CatalogCard) => readonly (string | number | null)[]) =>
    [...new Set(cards.flatMap(pick).filter((v): v is string | number => v !== null))];
  const byNumber = (a: number, b: number) => a - b;
  return {
    colors: collect((c) => c.colors).map(String),
    counters: (collect((c) => [c.counter]) as number[]).sort(byNumber),
    attributes: (collect((c) => c.attributes) as string[]).sort(),
    traits: (collect((c) => c.types) as string[]).sort((a, b) => a.localeCompare(b)),
    rarities: (collect((c) => [c.rarity]) as string[]).sort(),
    blocks: (collect((c) => [cardBlock(c)]) as string[]).sort(),
    costs: (collect((c) => [c.cost]) as number[]).sort(byNumber),
    powers: (collect((c) => [c.power]) as number[]).sort(byNumber),
  };
}

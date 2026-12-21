// How the catalog's stored values read on screen.
import type { CatalogCard } from '../catalog/catalog.ts';

export const COLOR_ORDER = ['red', 'green', 'blue', 'purple', 'black', 'yellow'];

export const TYPE_LABELS: Record<string, string> = {
  leader: 'Leader',
  character: 'Character',
  event: 'Event',
  stage: 'Stage',
  don: 'DON!!',
};

export const RARITY_LABELS: Record<string, string> = {
  L: 'Leader',
  C: 'Common',
  UC: 'Uncommon',
  R: 'Rare',
  SR: 'Super Rare',
  SEC: 'Secret Rare',
  P: 'Promo',
  DON: 'DON!!',
};

export function capitalise(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** "?" is how TCG Engines writes a card whose attribute is printed as unknown. */
export function attributeLabel(attribute: string): string {
  return attribute === '?' ? 'Unknown (?)' : capitalise(attribute);
}

export function colorsLabel(card: Pick<CatalogCard, 'colors'>): string {
  return card.colors.map(capitalise).join(' / ');
}

export function formatDate(date: string | null): string {
  if (!date) return '—';
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** A set's name without the code the official site writes after it, as in "... [OP-01]", for use beside a SetCode. */
export function setTitle(name: string): string {
  return name.replace(/\s*\[[^\]]+\]$/, '');
}

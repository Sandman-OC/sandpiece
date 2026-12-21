// The cards released after the pinned TCG Engines commit, as Sandpiece keeps
// them: one file a card under src/sets/cards/, holding its printed numbers and
// its effect in the engine's own format, never its text. The text and the
// image come from the official card list when the app builds (see the README).
import type {
  CardEffects,
  CharacterCard,
  EventCard,
  LeaderCard,
  OPAttribute,
  OPCard,
  OPColor,
  OPRarity,
  StageCard,
} from '@tcg/op-types';
import { OFFICIAL_SITE } from './official-cards.ts';

export interface NewPrinting {
  /** The printing's id as the official list writes it: OP18-001, OP18-001_p1. */
  id: string;
  rarity: OPRarity;
  /** The set it came out in, when not the card's own, e.g. P for a promotion printing. */
  setId?: string;
}

export interface NewCardDefinition {
  id: string;
  name: string;
  cardType: 'leader' | 'character' | 'event' | 'stage';
  color: OPColor[];
  rarity: OPRarity;
  /** TCG Engines' set id, e.g. OP18. */
  setId: string;
  cost?: number;
  power?: number;
  counter?: number;
  life?: number;
  attribute?: OPAttribute | OPAttribute[];
  traits?: string[];
  alternateNames?: string[];
  /** The card has a [Trigger]; the engine looks for one when the card leaves Life. */
  hasTrigger?: true;
  printings: NewPrinting[];
  /** The printed effect in TCG Engines' effect format; absent for a card with no effect. */
  effects?: CardEffects;
}

/**
 * A printing of a card the engine already holds that came out again in a
 * product newer than the pin, e.g. an alternate art of OP17-119 in OP-18.
 * The set id is the product's, so the printing counts for that set.
 */
export interface Reprint {
  cardId: string;
  printing: string;
  /** The set the printing came out in, e.g. OP18. */
  setId: string;
  rarity: OPRarity;
}

/** The engine's card with the later reprints added to its printings. */
export function withReprints(card: OPCard, reprints: readonly Reprint[]): OPCard {
  const extra = reprints.filter((r) => r.cardId === card.id && !card.printings.some((p) => p.id === r.printing));
  if (extra.length === 0) return card;
  return {
    ...card,
    printings: [
      ...card.printings,
      ...extra.map((r) => ({
        id: r.printing,
        artId: r.printing,
        setCode: r.setId,
        collectorNumber: r.cardId.replace(/^[^-]*-/, ''),
        rarity: r.rarity,
        imageUrl: cardImageUrl(r.printing),
      })),
    ],
  };
}

export function officialImageUrl(printingId: string): string {
  return `${OFFICIAL_SITE}/images/cardlist/card/${printingId}.png`;
}

/**
 * Where the app shows a newer printing's picture. The official site sends its
 * pictures with Cross-Origin-Resource-Policy: same-site, so a browser will not
 * show them on another site; scripts/fetch-official.ts saves each one in
 * .cache/card-images/ and vite.config.ts serves that folder at this address.
 */
export function cardImageUrl(printingId: string): string {
  return `/card-images/${printingId}.png`;
}

/** Text the engine reads only for whether it is there; the real text is the official list's. */
export const TRIGGER_MARKER = '[Trigger]';

function slug(name: string, id: string): string {
  const words = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${words}/${id.toLowerCase()}`;
}

/** The card as the engine reads it. Text fields are left for the catalog to fill from the official list. */
export function toEngineCard(def: NewCardDefinition): OPCard {
  const imageUrl = cardImageUrl(def.id);
  const base = {
    id: def.id,
    canonicalId: def.id,
    slug: slug(def.name, def.id),
    name: def.name,
    printings: def.printings.map((p) => ({
      id: p.id,
      artId: p.id,
      setCode: p.setId ?? def.setId,
      collectorNumber: p.id.replace(/^[^-]*-/, '').replace(/_.*$/, ''),
      rarity: p.rarity,
      imageUrl: cardImageUrl(p.id),
    })),
    color: def.color,
    rarity: def.rarity,
    setId: def.setId,
    ...(def.traits && { traits: def.traits }),
    ...(def.alternateNames && { alternateNames: def.alternateNames }),
    ...(def.attribute !== undefined && { attribute: def.attribute }),
    ...(def.effects && { effects: def.effects }),
    i18n: { en: { name: def.name, imageUrl } },
  };
  const trigger = def.hasTrigger ? { trigger: TRIGGER_MARKER } : {};
  switch (def.cardType) {
    case 'leader':
      return { ...base, cardType: 'leader', power: def.power ?? 0, life: def.life ?? 0 } satisfies LeaderCard;
    case 'character':
      return {
        ...base,
        cardType: 'character',
        cost: def.cost ?? 0,
        ...(def.power !== undefined && { power: def.power }),
        ...(def.counter !== undefined && { counter: def.counter }),
        ...trigger,
      } satisfies CharacterCard;
    case 'event':
      return { ...base, cardType: 'event', cost: def.cost ?? 0, ...trigger } satisfies EventCard;
    case 'stage':
      return { ...base, cardType: 'stage', cost: def.cost ?? 0, ...trigger } satisfies StageCard;
  }
}

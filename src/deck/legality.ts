// Whether a deck may be played in standard, rule by rule, with the cards that
// break each rule, so the deck builder can say why a deck is not legal.
// The rules are the official deck construction rules (Comprehensive Rules
// 5-1-2) and the official ban list in src/catalog/banlist.ts. Card-specific
// deck rules, such as a Leader that forbids some cards or a card that may be
// played in any number, are read from TCG Engines' card records. Which sets a
// regulation allows on a date comes from src/catalog/regulation.ts; the ban
// list applies under both regulations, as it covers every official and
// sanctioned tournament.
import { getCard, hasCard, validateDeckForFormat } from '@tcg/op-cards';
import type { CatalogCard } from '../catalog/catalog.ts';
import { allowedIn, cardBlock, standardWindow, today, type RegulationId } from '../catalog/regulation.ts';
import type { CardIndex } from './card-index.ts';
import { MAIN_DECK_SIZE, MAX_COPIES, type Deck } from './deck.ts';

export type RuleId =
  | 'known-cards'
  | 'leader'
  | 'main-types'
  | 'deck-size'
  | 'copies'
  | 'colours'
  | 'leader-rules'
  | 'banned'
  | 'banned-pairs'
  | 'regulation';

export interface RuleResult {
  rule: RuleId;
  /** What the rule asks, as the deck builder lists it. */
  label: string;
  passed: boolean;
  /** Why the deck breaks the rule; empty when it passes. */
  reason: string;
  /** Card numbers that break it. */
  cards: string[];
}

export interface Legality {
  legal: boolean;
  rules: RuleResult[];
}

const MAIN_TYPES = new Set(['character', 'event', 'stage']);

function rule(rule: RuleId, label: string, cards: string[], reason: (cards: string[]) => string): RuleResult {
  const passed = cards.length === 0;
  return { rule, label, passed, reason: passed ? '' : reason(cards), cards };
}

function list(ids: string[]): string {
  return ids.join(', ');
}

/** Cards a deck may hold any number of, such as OP01-075, by their own text. */
function unlimitedCopies(cardId: string): boolean {
  return hasCard(cardId) && (getCard(cardId).effects?.deckBuildingRules ?? []).some((r) => r.rule === 'unlimitedCopies');
}

/** Leaders TCG Engines models for one tournament event, not for standard play. */
function eventOnly(cardId: string): boolean {
  if (!hasCard(cardId)) return false;
  const card = getCard(cardId);
  return card.cardType === 'leader' && card.designatedEventsOnly === true;
}

/** Main-deck cards the Leader's own text keeps out of its deck. */
function forbiddenByLeader(deck: Deck): { cards: string[]; unsupported: boolean } {
  if (!deck.leader || !hasCard(deck.leader)) return { cards: [], unsupported: false };
  const entries = [
    { cardId: deck.leader, quantity: 1 },
    ...deck.main.filter((e) => hasCard(e.cardId)).map((e) => ({ cardId: e.cardId, quantity: e.count })),
  ];
  const result = validateDeckForFormat('standard', entries).rules.find((r) => r.kind === 'leader-restrictions');
  if (!result || result.passed) return { cards: [], unsupported: false };
  const cards = ((result.details as { cardId: string }[] | undefined) ?? []).map((d) => d.cardId);
  return { cards, unsupported: cards.length === 0 };
}

export interface CheckOptions {
  /** The day to judge the deck on, YYYY-MM-DD; today when absent. */
  date?: string;
}

export const REGULATION_LABELS: Record<RegulationId, string> = {
  standard: 'Standard',
  extra: 'Extra',
};

export function checkDeck(deck: Deck, index: CardIndex, options: CheckOptions = {}): Legality {
  const regulation = deck.regulation ?? 'standard';
  const date = options.date ?? today();
  const known = deck.main.filter((e) => index.get(e.cardId));
  const card = (id: string) => index.get(id)!;
  const leader: CatalogCard | undefined = deck.leader ? index.get(deck.leader) : undefined;
  const ids = known.map((e) => card(e.cardId).id);
  const total = deck.main.reduce((sum, e) => sum + e.count, 0);

  const copies = new Map<string, number>();
  for (const e of known) copies.set(card(e.cardId).id, (copies.get(card(e.cardId).id) ?? 0) + e.count);

  const forbidden = forbiddenByLeader(deck);
  const leaderEventOnly = leader ? eventOnly(leader.id) : false;
  const inDeck = new Set([...(leader ? [leader.id] : []), ...ids]);

  const rules: RuleResult[] = [
    rule(
      'known-cards',
      'Every card is in the card pool',
      [...(deck.leader && !leader ? [deck.leader] : []), ...deck.main.filter((e) => !index.get(e.cardId)).map((e) => e.cardId)],
      (c) => `Not in the card pool: ${list(c)}.`,
    ),
    {
      rule: 'leader',
      label: 'One Leader card',
      passed: leader?.type === 'leader' && !leaderEventOnly,
      reason: !deck.leader
        ? 'The deck has no Leader.'
        : leader?.type !== 'leader'
          ? `${deck.leader} is not a Leader card.`
          : leaderEventOnly
            ? `${leader.id} is a Leader for designated events only, not standard play.`
            : '',
      cards: deck.leader && (leader?.type !== 'leader' || leaderEventOnly) ? [deck.leader] : [],
    },
    rule(
      'main-types',
      'The main deck holds only Characters, Events and Stages',
      ids.filter((id) => !MAIN_TYPES.has(card(id).type)),
      (c) => `Only Characters, Events and Stages go in the main deck: ${list(c)}.`,
    ),
    {
      rule: 'deck-size',
      label: `${MAIN_DECK_SIZE} cards besides the Leader`,
      passed: total === MAIN_DECK_SIZE,
      reason:
        total === MAIN_DECK_SIZE
          ? ''
          : total < MAIN_DECK_SIZE
            ? `The deck has ${total} cards besides the Leader; add ${MAIN_DECK_SIZE - total}.`
            : `The deck has ${total} cards besides the Leader; remove ${total - MAIN_DECK_SIZE}.`,
      cards: [],
    },
    rule(
      'copies',
      `At most ${MAX_COPIES} copies of a card number`,
      [...copies].filter(([id, n]) => n > MAX_COPIES && !unlimitedCopies(id)).map(([id]) => id),
      (c) => `More than ${MAX_COPIES} copies: ${c.map((id) => `${id} (${copies.get(id)})`).join(', ')}.`,
    ),
    rule(
      'colours',
      "Every card shares a colour with the Leader",
      leader?.type === 'leader' ? ids.filter((id) => !card(id).colors.some((c) => leader.colors.includes(c))) : [],
      (c) => `Not in the Leader's colours (${leader!.colors.join(' and ')}): ${list(c)}.`,
    ),
    forbidden.unsupported
      ? {
          rule: 'leader-rules',
          label: "The Leader's own deck rules",
          passed: false,
          reason: `${deck.leader} has a deck rule Sandpiece cannot check yet.`,
          cards: [],
        }
      : rule('leader-rules', "The Leader's own deck rules", forbidden.cards, (c) => `${deck.leader}'s text keeps these out of its deck: ${list(c)}.`),
    rule(
      'banned',
      'No banned cards',
      [...inDeck].filter((id) => card(id).banned),
      (c) => `Banned: ${list(c)}.`,
    ),
    rule(
      'banned-pairs',
      'No two cards banned together',
      [...inDeck].filter((id) => card(id).bannedWith.some((other) => inDeck.has(other))),
      (c) => {
        const pairs = new Set(
          c.flatMap((id) => card(id).bannedWith.filter((o) => inDeck.has(o)).map((o) => [id, o].sort().join(' with '))),
        );
        return `These may not share a deck: ${[...pairs].join('; ')}.`;
      },
    ),
    rule(
      'regulation',
      `Every card is allowed in ${REGULATION_LABELS[regulation]}`,
      [...inDeck].filter((id) => !allowedIn(regulation, cardBlock(card(id)), date).allowed),
      (c) => {
        const groups = new Map<string, string[]>();
        for (const id of c) {
          const block = cardBlock(card(id));
          const key = `${card(id).setCode} (${block ? `Block ${block}` : 'no Block Number'})`;
          groups.set(key, [...(groups.get(key) ?? []), id]);
        }
        const period = standardWindow(date);
        const allows = period
          ? ` ${REGULATION_LABELS[regulation]} allows Blocks ${period.blocks[0]} to ${period.blocks.at(-1)} and X.`
          : '';
        return `Not allowed in ${REGULATION_LABELS[regulation]}: ${[...groups]
          .map(([key, ids]) => `${key}: ${list(ids)}`)
          .join('; ')}.${allows}`;
      },
    ),
  ];
  return { legal: rules.every((r) => r.passed), rules };
}

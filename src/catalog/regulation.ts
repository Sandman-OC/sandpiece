// Which cards each official tournament regulation allows, decided by the set
// a card comes from. From 1 April 2026 the One Piece Card Game has two
// regulations (https://en.onepiece-cardgame.com/topics/013.php, 23 July 2025):
//
// - Standard: only cards whose Block Number is in the current window, about
//   three years of the latest sets. April 2026 to March 2027 allows Blocks 2
//   to 5; April 2027 to March 2028 allows Blocks 3 to 6. Block X cards are
//   always allowed.
// - Extra: every Block, from 1 to the latest.
//
// Before 1 April 2026 there was one regulation and every card was allowed.
// A card's Block Number is its set's (SET_BLOCKS), unless the official list
// of Block Number updates or the official card list gives that card number
// its own (regulation-cards.ts, regulation-promos.ts). The ban list
// (banlist.ts) applies on top.
import { CARD_BLOCKS } from './regulation-cards.ts';
import { PROMO_BLOCKS } from './regulation-promos.ts';

export const BLOCK_SYSTEM_SOURCE = 'https://en.onepiece-cardgame.com/topics/013.php';
export const BLOCK_UPDATES_SOURCE = 'https://en.onepiece-cardgame.com/news/blockicon-card.html';
export const CARD_LIST_SOURCE = 'https://en.onepiece-cardgame.com/cardlist/';

/** "X" is the Block of cards that stay allowed in Standard whatever the window. */
export type Block = '1' | '2' | '3' | '4' | '5' | '6' | 'X';

export type RegulationId = 'standard' | 'extra';

export interface StandardWindow {
  /** First and last day, YYYY-MM-DD. */
  from: string;
  to: string;
  blocks: Block[];
}

export const STANDARD_WINDOWS: readonly StandardWindow[] = [
  { from: '2026-04-01', to: '2027-03-31', blocks: ['2', '3', '4', '5'] },
  { from: '2027-04-01', to: '2028-03-31', blocks: ['3', '4', '5', '6'] },
];

export const BLOCK_SYSTEM_START = '2026-04-01';

/**
 * The Block Number of each set, by the code printed on its products. The
 * announcement groups boosters four to a Block (OP-01 to OP-04 are Block 1,
 * OP-05 to OP-08 Block 2, and so on); starter decks, extra boosters and
 * premium boosters take the Block printed on their cards in the official
 * card list (read 20 December 2026).
 */
export const SET_BLOCKS: Readonly<Record<string, Block>> = {
  'OP-01': '1',
  'OP-02': '1',
  'OP-03': '1',
  'OP-04': '1',
  // The official card list prints Block 1 on most OP-05 cards; the ones it
  // prints as Block 2 are listed in regulation-cards.ts.
  'OP-05': '1',
  'OP-06': '2',
  'OP-07': '2',
  'OP-08': '2',
  'OP-09': '3',
  'OP-10': '3',
  'OP-11': '3',
  'OP-12': '3',
  'OP-13': '4',
  'OP-14': '4',
  'OP-15': '4',
  'OP-16': '5',
  'OP-17': '5',
  // OP-18, EB-05, ST-37 and ST-38 came out after the pinned engine's card pool.
  'OP-18': '5',
  'EB-01': '2',
  'EB-02': '3',
  'EB-03': '4',
  'EB-04': '4',
  'EB-05': '5',
  'PRB-01': '3',
  'PRB-02': '3',
  'ST-01': '1',
  'ST-02': '1',
  'ST-03': '1',
  'ST-04': '1',
  'ST-05': '1',
  'ST-06': '1',
  'ST-07': '1',
  'ST-08': '1',
  'ST-09': '1',
  'ST-10': '2',
  'ST-11': '2',
  'ST-12': '2',
  'ST-13': '2',
  'ST-14': '2',
  'ST-15': '3',
  'ST-16': '3',
  'ST-17': '3',
  'ST-18': '3',
  'ST-19': '3',
  'ST-20': '3',
  'ST-21': '3',
  'ST-22': '3',
  'ST-23': '3',
  'ST-24': '3',
  'ST-25': '3',
  'ST-26': '3',
  'ST-27': '3',
  'ST-28': '3',
  'ST-29': '4',
  'ST-30': '5',
  'ST-31': '5',
  'ST-32': '5',
  'ST-33': '5',
  'ST-34': '5',
  'ST-35': '5',
  'ST-36': '5',
  'ST-37': '5',
  'ST-38': '5',
};

/** Promotion cards have no Block of their own set; each takes the one printed on it. */
function promoBlock(cardId: string): Block | null {
  const n = Number(cardId.slice(2));
  return PROMO_BLOCKS.find(([from, to]) => n >= Number(from.slice(2)) && n <= Number(to.slice(2)))?.[2] ?? null;
}

/** The card's Block Number, or null when no official source gives one. */
export function cardBlock(card: { id: string; setCode: string }): Block | null {
  return CARD_BLOCKS[card.id] ?? (card.setCode === 'P' ? promoBlock(card.id) : (SET_BLOCKS[card.setCode] ?? null));
}

export function standardWindow(date: string): StandardWindow | null {
  return STANDARD_WINDOWS.find((w) => date >= w.from && date <= w.to) ?? null;
}

export interface CardRegulation {
  allowed: boolean;
  /** Why not, when it is not allowed. */
  reason: string;
}

/** Whether a regulation allows a card on a date, by its Block Number alone; bans are checked apart. */
export function allowedIn(regulation: RegulationId, block: Block | null, date: string): CardRegulation {
  if (regulation === 'extra' || date < BLOCK_SYSTEM_START) return { allowed: true, reason: '' };
  if (block === 'X') return { allowed: true, reason: '' };
  const window = standardWindow(date);
  if (!window) return { allowed: false, reason: `no Standard Block window is announced for ${date}` };
  if (block === null) return { allowed: false, reason: 'no Block Number on the official card list' };
  if (window.blocks.includes(block)) return { allowed: true, reason: '' };
  return { allowed: false, reason: `Block ${block}; Standard allows Blocks ${window.blocks[0]} to ${window.blocks.at(-1)} and X` };
}

/** A run of sets of one kind with consecutive numbers, such as OP-06 to OP-18; from and to are equal for one set. */
export interface SetSpan {
  from: string;
  to: string;
}

const KIND_ORDER = ['OP', 'EB', 'PRB', 'ST'];

/**
 * The set codes whose Block a Standard window allows, as runs such as OP-06
 * to OP-18. Cards with a Block of their own (Block X, the official updates,
 * promotion cards) are not sets and are left out.
 */
export function standardSetSpans(window: StandardWindow): SetSpan[] {
  const parse = (code: string) => {
    const [kind = '', number = ''] = code.split('-');
    return { code, kind, number: Number(number) };
  };
  const rank = (kind: string) => (KIND_ORDER.includes(kind) ? KIND_ORDER.indexOf(kind) : KIND_ORDER.length);
  const allowed = Object.entries(SET_BLOCKS)
    .filter(([, block]) => window.blocks.includes(block))
    .map(([code]) => parse(code))
    .sort((a, b) => rank(a.kind) - rank(b.kind) || a.kind.localeCompare(b.kind) || a.number - b.number);
  const spans: (SetSpan & { kind: string; last: number })[] = [];
  for (const set of allowed) {
    const run = spans.at(-1);
    if (run && run.kind === set.kind && run.last === set.number - 1) Object.assign(run, { to: set.code, last: set.number });
    else spans.push({ from: set.code, to: set.code, kind: set.kind, last: set.number });
  }
  return spans.map(({ from, to }) => ({ from, to }));
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

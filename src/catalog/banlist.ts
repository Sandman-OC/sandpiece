// The official banned list for standard play, as the English site's
// "Cards with Active Restrictions" listed it on 27 November 2026
// (https://en.onepiece-cardgame.com/rules/restriction/). No card was
// restricted to one copy then. A ban covers every printing of the card
// number, parallels included.

export interface Ban {
  cardId: string;
  /** The date it took effect, YYYY-MM-DD; null where the official pages do not say clearly. */
  since: string | null;
  source: string;
}

export interface BannedPair {
  /** Two cards that may not be in the same deck. */
  cards: [string, string];
  since: string;
  source: string;
}

const SITE = 'https://en.onepiece-cardgame.com';
const ARCHIVE = `${SITE}/news/restriction-archive.html`;

export const BANNED: readonly Ban[] = [
  { cardId: 'OP06-116', since: '2024-06-21', source: ARCHIVE },
  { cardId: 'ST10-001', since: '2024-09-06', source: ARCHIVE },
  // The archive's heading for this ban reads 1 April 2025 but sits among cards
  // unbanned on 1 April 2026, so its date is left open.
  { cardId: 'OP06-086', since: null, source: ARCHIVE },
  { cardId: 'OP03-040', since: '2025-08-30', source: `${SITE}/topics/019.php` },
  { cardId: 'OP06-047', since: '2026-04-01', source: `${SITE}/topics/029.php` },
  { cardId: 'OP14-020', since: '2026-10-12', source: `${SITE}/news/restriction-261001.html` },
];

export const BANNED_PAIRS: readonly BannedPair[] = [
  { cards: ['OP11-040', 'OP11-067'], since: '2025-08-30', source: `${SITE}/topics/019.php` },
  { cards: ['OP11-040', 'OP08-069'], since: '2025-08-30', source: `${SITE}/topics/019.php` },
  { cards: ['OP07-115', 'EB04-058'], since: '2026-04-10', source: `${SITE}/news/restriction-260501.html` },
  // EB05-001 is not in the pinned card pool yet; the pair applies once it is.
  { cards: ['EB05-001', 'OP13-001'], since: '2026-11-27', source: `${SITE}/news/restriction-2611.html` },
  { cards: ['EB05-001', 'OP01-002'], since: '2026-11-27', source: `${SITE}/news/restriction-2611.html` },
];

export const BANLIST_AS_OF = '2026-11-27';

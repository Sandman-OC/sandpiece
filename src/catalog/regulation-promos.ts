// The Block Number printed on each promotion card in the official card list
// (https://en.onepiece-cardgame.com/cardlist/, read 20 December 2026), kept
// apart from regulation-cards.ts so neither file lists a whole card pool.
import type { Block } from './regulation.ts';

/**
 * Promotion cards by number range and the Block printed on them in the
 * official card list. Numbers outside every range are not on the English
 * card list and have no Block.
 */
export const PROMO_BLOCKS: readonly [from: string, to: string, block: Block][] = [
  ['P-001', 'P-037', '1'],
  ['P-039', 'P-039', '1'],
  ['P-041', 'P-063', '2'],
  ['P-065', 'P-065', '2'],
  ['P-068', 'P-070', '2'],
  ['P-071', 'P-072', '3'],
  ['P-073', 'P-076', '2'],
  ['P-077', 'P-079', '3'],
  ['P-081', 'P-085', '3'],
  ['P-088', 'P-093', '3'],
  ['P-096', 'P-100', '3'],
  ['P-101', 'P-107', '4'],
  ['P-110', 'P-113', '4'],
  ['P-115', 'P-115', '4'],
  ['P-117', 'P-117', '4'],
  ['P-119', 'P-119', '4'],
  ['P-135', 'P-135', '5'],
  ['P-155', 'P-157', '5'],
];

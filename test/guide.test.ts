// The deck guide, as the approved plan for coaching and matchup tools asks
// (part deck-guide): a deck read against its Leader's tournament lists, and
// its opening odds from its own counts. The comparison reads one real Rocks
// list - the winner of a 10-player event, which runs Wang Zhi and neither
// Streusen nor Kaido - against the other 65 of the pinned December 2026
// Rocks lists (test/fixtures/rocks-lists.json). Its expected rows were
// counted from that file by hand, card by card.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atLeastOne, compareToLists, openingOdds, readGuideHash, guideHash } from '../src/guide/guide.ts';
import type { FieldList } from '../src/field/types.ts';

const rocks: FieldList[] = JSON.parse(readFileSync('test/fixtures/rocks-lists.json', 'utf8'));
const isWinner = (l: FieldList) => l.event.id === '6ad6412d8a8383117e3ef3e2' && l.placing === 1;
const winner = rocks.find(isWinner)!;
const others = rocks.filter((l) => !isWinner(l));

const WANG_ZHI = 'OP17-041';
const KAIDO = 'OP17-042';
const STREUSEN = 'OP17-050';

test('one Rocks list against the other 65: the cards every list runs, those it lacks and those few run', () => {
  assert.equal(others.length, 65);
  const c = compareToLists(winner.cards, others)!;
  assert.equal(c.lists, 65);
  assert.deepEqual(
    c.everyList.map((r) => r.cardId).sort(),
    ['OP17-040', 'OP17-045', 'OP17-046', 'OP17-048', 'OP17-049', 'OP17-054', 'OP17-055', 'OP17-056', 'OP17-118'],
  );
  assert.ok(c.everyList.every((r) => r.lists === 65 && r.yours === 4));
  // OP17-045 is the one card every list runs at fewer than 4 copies somewhere: 256 copies in 65 lists.
  assert.equal(c.everyList.find((r) => r.cardId === 'OP17-045')!.listCopies, 256 / 65);
  // Kaido is in 56 lists with 149 copies, Streusen in 52 with 151; the winner runs neither.
  assert.deepEqual(
    c.missing.map((r) => [r.cardId, r.lists, r.listCopies, r.yours]),
    [
      [KAIDO, 56, 149 / 56, 0],
      [STREUSEN, 52, 151 / 52, 0],
    ],
  );
  // A quarter of 65 is 16.25: OP17-043 is in 7 lists, OP14-049 in 13.
  assert.deepEqual(
    c.unusual.map((r) => [r.cardId, r.lists, r.yours]),
    [
      ['OP17-043', 7, 2],
      ['OP14-049', 13, 1],
    ],
  );
  // A list with Wang Zhi and no Streusen or Kaido is nearest a Wang Zhi type, not the Streusen and Kaido one.
  assert.ok(c.types[c.closest]!.marks.some((m) => m.cardId === WANG_ZHI));
});

test('a 5-card hand holds one of 12 cards in 50 as the hypergeometric law says', () => {
  // C(38,5) = 38·37·36·35·34 / 120 = 501,942 hands miss, out of C(50,5) = 2,118,760.
  const keep = 1 - 501942 / 2118760;
  assert.ok(Math.abs(atLeastOne(12, 50) - keep) < 1e-12);
  // The redraw is a fresh 5 from all 50, so both hands miss with chance miss².
  const deck: Record<string, number> = { A: 4, B: 4, C: 4, D: 38 };
  const facts = (id: string) => ({ type: 'character', cost: id === 'D' ? 5 : id === 'C' ? 2 : 1, counter: null });
  const odds = openingOdds(deck, facts);
  assert.equal(odds.hits, 12);
  assert.ok(Math.abs(odds.keep - keep) < 1e-12);
  assert.ok(Math.abs(odds.withRedraw - (1 - (501942 / 2118760) ** 2)) < 1e-12);
});

test('a guide address keeps its Leader and deck through a reload', () => {
  const hash = guideHash('OP17-039', winner.cards);
  assert.deepEqual(readGuideHash(hash), { leader: 'OP17-039', deck: winner.cards });
  assert.deepEqual(readGuideHash('#guide/OP17-039'), { leader: 'OP17-039', deck: {} });
});

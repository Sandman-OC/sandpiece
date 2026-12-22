// Deck types for the field, as the approved plan for coaching and matchup
// tools asks (part 1): each Leader's tournament lists grouped into up to 3
// types of at least 5 lists, named by the cards that set them apart, and
// each type's share of an opponent narrowing as their cards are seen. The
// sizes and shares below are the plan's, for the 66 Rocks.D.Xebec lists of
// the December 2026 snapshot, kept in test/fixtures/rocks-lists.json so a
// field refresh does not change them; the every-Leader check reads the
// snapshot as it is.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fieldLists } from '../src/field/index.ts';
import { deckTypes, MIN_TYPE_LISTS, typeShares } from '../src/field/deck-types.ts';
import type { FieldList } from '../src/field/types.ts';

const rocks: FieldList[] = JSON.parse(readFileSync('test/fixtures/rocks-lists.json', 'utf8'));
// Card numbers of the Rocks lists' Characters and Event the plan names.
const WANG_ZHI = 'OP17-041';
const KAIDO = 'OP17-042';
const STREUSEN = 'OP17-050';
const DON_MARLON = 'OP17-052';
const BUCKIN = 'OP08-051';
const EVENT = 'EB02-030';

const percents = (seq: readonly string[]) => {
  const seen = new Map<string, number>();
  for (const id of seq) seen.set(id, (seen.get(id) ?? 0) + 1);
  return typeShares(deckTypes(rocks), seen).shares.map((s) => Math.round(s * 100));
};

test('the Rocks lists form types of 48, 12 and 6, named by the cards that set them apart', () => {
  const types = deckTypes(rocks);
  assert.deepEqual(
    types.map((t) => [t.lists.length, t.marks.map((m) => m.cardId)]),
    [
      [48, [STREUSEN, KAIDO]],
      [12, [WANG_ZHI, DON_MARLON]],
      [6, [WANG_ZHI, BUCKIN]],
    ],
  );
  assert.ok(types.every((t) => t.lists.includes(t.medoid)));
});

test('the types do not depend on the order the lists arrive in', () => {
  const sizes = (lists: typeof rocks) => deckTypes(lists).map((t) => t.lists.map((l) => `${l.event.id} ${l.placing}`).sort());
  assert.deepEqual(sizes([...rocks].reverse()), sizes(rocks));
});

test('every Leader gets types of at least 5 lists, and one type below 10 lists', () => {
  const leaders = [...new Set(fieldLists.map((l) => l.leader))];
  for (const leader of leaders) {
    const lists = fieldLists.filter((l) => l.leader === leader);
    const types = deckTypes(lists);
    assert.equal(types.reduce((n, t) => n + t.lists.length, 0), lists.length, leader);
    assert.ok(types.length >= 1 && types.length <= 3, leader);
    if (lists.length < 2 * MIN_TYPE_LISTS) assert.equal(types.length, 1, leader);
    else assert.ok(types.every((t) => t.lists.length >= MIN_TYPE_LISTS), leader);
  }
});

test('shares narrow as the plan shows: to the Streusen type after Kaido, Don Marlon and Streusen', () => {
  assert.deepEqual(percents([]), [73, 18, 9]);
  assert.deepEqual(percents([KAIDO, DON_MARLON, STREUSEN]), [99, 1, 0]);
});

test('shares narrow as the plan shows: to the Buckin type after two Wang Zhi and EB02-030', () => {
  assert.deepEqual(percents([WANG_ZHI, WANG_ZHI, EVENT]), [1, 26, 74]);
});

test('a card no Rocks list runs lowers every list alike and is reported as fitting no list', () => {
  const types = deckTypes(rocks);
  // A card Luffy (OP13-001) lists run.
  const stranger = 'OP01-016';
  assert.ok(rocks.every((l) => !l.cards[stranger]));
  const before = typeShares(types, new Map());
  const after = typeShares(types, new Map([[stranger, 1]]));
  assert.equal(before.fitsNoList, false);
  assert.equal(after.fitsNoList, true);
  after.shares.forEach((s, i) => assert.ok(Math.abs(s - before.shares[i]!) < 1e-12));
  assert.equal(typeShares(types, new Map([[WANG_ZHI, 2]])).fitsNoList, false);
});

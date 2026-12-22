// Matchup games against one Leader's tournament lists, as the approved plan
// for coaching and matchup tools asks (part matchup-arena): each game deals
// the computer one of the Leader's lists from the game's seed, so the same
// seed deals the same list; with flex variants, 2 to 4 of the list's flex
// cards (cards fewer than 90% of the Leader's lists run) are swapped for
// cards other lists run, and the deck stays rule-legal. The Rocks.D.Xebec
// lists are the real ones kept in test/fixtures/rocks-lists.json; the
// one-list Leader is read from the saved field, as only it holds the lists
// of that Leader's colours.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog } from '../src/catalog/catalog.ts';
import { cards as pool } from '../src/catalog/pool.ts';
import { checkDeck, indexCards } from '../src/deck/index.ts';
import { asDeck, dealFieldList, type FieldChoice } from '../src/field/deal.ts';
import { deckTypes } from '../src/field/deck-types.ts';
import { fieldLists } from '../src/field/index.ts';
import type { FieldList } from '../src/field/types.ts';
import { GameHost } from '../src/game/host.ts';
import type { GameSettings } from '../src/game/protocol.ts';

const rocks: FieldList[] = JSON.parse(readFileSync('test/fixtures/rocks-lists.json', 'utf8'));
const ROCKS = 'OP17-039';
const index = indexCards(buildCatalog(pool));
const SEEDS = Array.from({ length: 40 }, (_, i) => `seed-${i}`);
const counts = (main: readonly string[]) => {
  const c: Record<string, number> = {};
  for (const id of main) c[id] = (c[id] ?? 0) + 1;
  return c;
};
const sameCards = (a: Record<string, number>, b: Record<string, number>) =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([id, n]) => b[id] === n);

test('the same seed deals the same tournament list, and other seeds deal other lists of the Leader', () => {
  const choice: FieldChoice = { leaderId: ROCKS, variants: 'real' };
  const first = dealFieldList(choice, 'restart-me', rocks, index);
  assert.deepEqual(dealFieldList(choice, 'restart-me', rocks, index), first);
  // A real list is dealt whole: its cards are exactly one saved list's, and the dialog's facts are that list's.
  const source = rocks.find((l) => sameCards(l.cards, counts(first.deck.main)));
  assert.ok(source, 'the deck is one of the saved lists');
  assert.equal(first.dealt.event.name, source.event.name);
  assert.equal(first.dealt.placing, source.placing);
  assert.deepEqual(first.dealt.swaps, []);
  const dealtLists = new Set(SEEDS.map((seed) => JSON.stringify(counts(dealFieldList(choice, seed, rocks, index).deck.main))));
  assert.ok(dealtLists.size > 10, `40 seeds dealt ${dealtLists.size} different lists of 66`);
});

test('a game restarted on its seed deals the computer the same list, and its record names it', () => {
  const settings: GameSettings = {
    seed: 'matchup',
    player: { kind: 'ready', id: 'red-aggro' },
    computer: { kind: 'field', leaderId: ROCKS, variants: 'flex' },
    level: 'easy',
    order: 'first',
  };
  const game = new GameHost(settings);
  const again = new GameHost(settings);
  assert.deepEqual(again.record.decks.computer, game.record.decks.computer);
  assert.deepEqual(again.record.computerList, game.record.computerList);
  assert.equal(game.record.computerList?.leader, ROCKS);
  assert.equal(game.record.decks.computer.leader, ROCKS);
  // A ready-made deck is no tournament list, so its record names none.
  assert.equal(new GameHost({ ...settings, computer: { kind: 'ready', id: 'yellow-trigger' } }).record.computerList, undefined);
});

test('a chosen deck type deals only lists of that type', () => {
  const type = deckTypes(rocks)[1]!;
  for (const seed of SEEDS) {
    const { deck } = dealFieldList({ leaderId: ROCKS, type: 1, variants: 'real' }, seed, rocks, index);
    assert.ok(type.lists.some((l) => sameCards(l.cards, counts(deck.main))), `seed ${seed} dealt a list of the type`);
  }
});

function assertFlexDeals(leaderId: string, lists: readonly FieldList[], reference: readonly FieldList[]) {
  for (const seed of SEEDS) {
    const { deck, dealt } = dealFieldList({ leaderId, variants: 'flex' }, seed, lists, index);
    const cards = counts(deck.main);
    assert.equal(deck.main.length, 50);
    assert.ok(checkDeck(asDeck(leaderId, cards), index).legal, `seed ${seed}: the swapped deck is legal`);
    assert.ok(dealt.swaps.length >= 2 && dealt.swaps.length <= 4, `seed ${seed} swapped ${dealt.swaps.length}`);
    for (const swap of dealt.swaps) {
      const runBy = reference.filter((l) => swap.out in l.cards).length;
      assert.ok(runBy < 0.9 * reference.length, `${swap.out} is a flex card: ${runBy} of ${reference.length} lists run it`);
      assert.ok(!(swap.out in cards), `${swap.out} went out`);
      assert.equal(cards[swap.in], swap.copies, `${swap.in} came in with the copies ${swap.out} had`);
      assert.ok(reference.some((l) => swap.in in l.cards), `${swap.in} is run by another list`);
    }
  }
}

test('flex variants swap 2 to 4 flex cards for cards other lists of the Leader run, and the deck stays legal', () => {
  assertFlexDeals(ROCKS, rocks, rocks);
});

test("a Leader with one list swaps in cards from lists of its colours, and the deck stays legal", () => {
  // Rebecca OP15-039 has one list in the saved field; blue Leaders' lists are its reference.
  const own = fieldLists.filter((l) => l.leader === 'OP15-039');
  assert.equal(own.length, 1);
  const blue = fieldLists.filter((l) => {
    const leader = pool.find((c) => c.id === l.leader)!;
    return leader.color.length === 1 && leader.color[0] === 'blue';
  });
  assert.ok(blue.length > 1);
  assertFlexDeals('OP15-039', fieldLists, blue);
});

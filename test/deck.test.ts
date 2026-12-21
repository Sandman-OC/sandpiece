// The deck builder's rules from the approved plan: a Leader plus 50 cards, at
// most 4 copies, in the Leader's colours, respecting the ban list, and saying
// why a deck is illegal; the text list format (4xOP01-016 a line) both ways;
// decks saved in the browser; starter decks preloaded; and, as asked later,
// legality decided by the set a card comes from under the official Standard
// and Extra regulations. Each legality rule starts from the real ST-01
// starter deck under Extra, where every set is allowed, and breaks only that rule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog } from '../src/catalog/catalog.ts';
import { cards } from '../src/catalog/pool.ts';
import {
  addCard,
  checkDeck,
  formatDeckList,
  indexCards,
  loadDecks,
  parseDeckList,
  saveDecks,
  starterDecks,
  STORAGE_KEY,
  type Deck,
  type RuleId,
} from '../src/deck/index.ts';
import st01 from '../src/deck/starters/st01.ts';
import { cardBlock, STANDARD_WINDOWS, standardSetSpans } from '../src/catalog/regulation.ts';

const index = indexCards(buildCatalog(cards));

function st01Deck(): Deck {
  const { leader, main } = parseDeckList(st01, index);
  return { id: 'test', name: 'ST-01', leader, main, regulation: 'extra' };
}

// A day in the April 2026 to March 2027 Standard window.
const DATE = '2026-12-20';

function failing(deck: Deck, date = DATE): Record<string, string> {
  return Object.fromEntries(checkDeck(deck, index, { date }).rules.filter((r) => !r.passed).map((r) => [r.rule, r.reason]));
}

function only(deck: Deck, rule: RuleId): string {
  const broken = failing(deck);
  assert.deepEqual(Object.keys(broken), [rule], JSON.stringify(broken));
  assert.equal(checkDeck(deck, index, { date: DATE }).legal, false);
  return broken[rule]!;
}

test('the ST-01 starter deck as sold is legal', () => {
  const deck = st01Deck();
  assert.equal(deck.leader, 'ST01-001');
  assert.equal(deck.main.reduce((n, e) => n + e.count, 0), 50);
  assert.deepEqual(failing(deck), {});
  assert.equal(checkDeck(deck, index, { date: DATE }).legal, true);
});

test('leader: a deck needs a Leader card', () => {
  assert.equal(only({ ...st01Deck(), leader: null }, 'leader'), 'The deck has no Leader.');
  assert.equal(only({ ...st01Deck(), leader: 'ST01-012' }, 'leader'), 'ST01-012 is not a Leader card.');
});

test('leader: a Leader for designated events only is not for standard play', () => {
  const deck = { ...st01Deck(), leader: 'EVENT-LEADER-MONKEY-D-LUFFY' };
  assert.match(failing(deck).leader!, /designated events only/);
});

test('deck size: 50 cards besides the Leader', () => {
  const short = addCard(st01Deck(), 'ST01-002', -1);
  assert.equal(only(short, 'deck-size'), 'The deck has 49 cards besides the Leader; add 1.');
  const long = addCard(addCard(st01Deck(), 'ST01-011', 1), 'ST01-012', 1);
  assert.equal(only(long, 'deck-size'), 'The deck has 52 cards besides the Leader; remove 2.');
});

test('copies: at most 4 of a card number', () => {
  // ST01-011 is in at 2; two more and two fewer of another keep the size at 50.
  const deck = addCard(addCard(addCard(st01Deck(), 'ST01-011', 3), 'ST01-002', -2), 'ST01-003', -1);
  assert.equal(only(deck, 'copies'), 'More than 4 copies: ST01-011 (5).');
});

test('copies: an alternate art counts with its card number', () => {
  // OP01-016_p1 is an alternate art of OP01-016 Nami.
  const list = `${formatDeckList(addCard(addCard(st01Deck(), 'ST01-002', -4), 'ST01-003', -1))}\n3xOP01-016\n2xOP01-016_p1`;
  const { leader, main, problems } = parseDeckList(list, index);
  assert.deepEqual(problems, []);
  assert.deepEqual(main.find((e) => e.cardId === 'OP01-016'), { cardId: 'OP01-016', count: 5 });
  assert.equal(only({ id: 't', name: 't', leader, main, regulation: 'extra' }, 'copies'), 'More than 4 copies: OP01-016 (5).');
});

test('copies: a card whose own text allows any number may have more than 4', () => {
  // OP01-075 Pacifista's text lets a deck hold any number of it.
  const deck: Deck = { id: 't', name: 't', leader: 'ST03-001', main: [{ cardId: 'OP01-075', count: 50 }], regulation: 'extra' };
  assert.deepEqual(failing(deck), {});
});

test("colours: every card shares a colour with the Leader", () => {
  // ST02-002 is green; the ST-01 Leader is red.
  const deck = addCard(addCard(st01Deck(), 'ST01-002', -1), 'ST02-002', 1);
  assert.equal(only(deck, 'colours'), "Not in the Leader's colours (red): ST02-002.");
});

test('main deck types: a Leader in the main deck is named', () => {
  // A list with two Leaders keeps the second in the main deck, where the check names it.
  const list = formatDeckList(addCard(st01Deck(), 'ST01-002', -1)) + '\n1xOP01-001';
  const { leader, main } = parseDeckList(list, index);
  assert.equal(leader, 'ST01-001');
  assert.equal(
    only({ id: 't', name: 't', leader, main, regulation: 'extra' }, 'main-types'),
    'Only Characters, Events and Stages go in the main deck: OP01-001.',
  );
});

test("leader rules: cards the Leader's own text keeps out", () => {
  // OP12-001 Silvers Rayleigh is red, and its deck may not hold cards costing
  // 5 or more. In ST-01 only ST01-012 costs that much (5).
  const deck = { ...st01Deck(), leader: 'OP12-001' };
  assert.equal(only(deck, 'leader-rules'), "OP12-001's text keeps these out of its deck: ST01-012.");
});

test('banned: a banned card is named with the rule', () => {
  // ST10-001 is a banned Leader; OP06-116 is a banned card.
  assert.equal(only({ ...st01Deck(), leader: 'ST10-001' }, 'banned'), 'Banned: ST10-001.');
  const deck = addCard(addCard(st01Deck(), 'ST01-002', -1), 'OP06-116', 1);
  assert.match(failing(deck).banned!, /^Banned: OP06-116\.$/);
});

test('banned pairs: two cards banned together are named as a pair', () => {
  // OP11-040 Monkey.D.Luffy may not share a deck with OP11-067 Charlotte Katakuri.
  const deck: Deck = { id: 't', name: 't', leader: 'OP11-040', main: [{ cardId: 'OP11-067', count: 1 }], regulation: 'extra' };
  assert.equal(failing(deck)['banned-pairs'], 'These may not share a deck: OP11-040 with OP11-067.');
});

test('unknown cards: a card number not in the pool is named', () => {
  const deck = addCard(addCard(st01Deck(), 'ST01-002', -1), 'OP99-999', 1);
  assert.equal(only(deck, 'known-cards'), 'Not in the card pool: OP99-999.');
});

test('regulation: Standard leaves out Block 1 sets, from 1 April 2026', () => {
  // ST-01 is Block 1. The official Block Number updates make ST01-011 a
  // Block 4 card, so it alone of the deck stays allowed.
  const standard = { ...st01Deck(), regulation: 'standard' as const };
  const block1 = ['001', '002', '003', '004', '005', '006', '007', '008', '009', '010', '012', '013', '014', '015', '016', '017'];
  assert.equal(
    only(standard, 'regulation'),
    `Not allowed in Standard: ST-01 (Block 1): ${block1.map((n) => `ST01-${n}`).join(', ')}. ` +
      'Standard allows Blocks 2 to 5 and X.',
  );
  // The day before the Block Number System began, every set was allowed.
  assert.deepEqual(failing(standard, '2026-03-31'), {});
});

// Asked later: the app names sets by code, not by the dates a regulation runs between.
test('regulation: Standard names the sets it allows by code', () => {
  const [now, next] = STANDARD_WINDOWS;
  // April 2026 to March 2027, Blocks 2 to 5: OP-06 is the first Block 2
  // booster, EB-01 is Block 2 and ST-10 the first Block 2 deck.
  assert.deepEqual(standardSetSpans(now!), [
    { from: 'OP-06', to: 'OP-18' },
    { from: 'EB-01', to: 'EB-05' },
    { from: 'PRB-01', to: 'PRB-02' },
    { from: 'ST-10', to: 'ST-38' },
  ]);
  // From April 2027, Blocks 3 to 6: Block 2's OP-06 to OP-08, EB-01 and ST-10 to ST-14 leave.
  assert.deepEqual(standardSetSpans(next!), [
    { from: 'OP-09', to: 'OP-18' },
    { from: 'EB-02', to: 'EB-05' },
    { from: 'PRB-01', to: 'PRB-02' },
    { from: 'ST-15', to: 'ST-38' },
  ]);
});

test('regulation: Extra allows every Block', () => {
  assert.deepEqual(failing({ ...st01Deck(), regulation: 'extra' }), {});
});

test('regulation: a Standard deck of Block 5 cards is legal, and Block X cards stay allowed', () => {
  // ST-30 is Block 5. OP01-016 Nami is red and Block X.
  const st30 = starterDecks(index).find((d) => d.id === 'starter-st30')!;
  assert.equal(st30.regulation, undefined);
  assert.deepEqual(failing(st30), {});
  const withNami = addCard(addCard(st30, st30.main[0]!.cardId, -1), 'OP01-016', 1);
  assert.deepEqual(failing(withNami), {});
  // From April 2027 Standard moves to Blocks 3 to 6; ST-30 stays in.
  assert.deepEqual(failing(st30, '2027-04-01'), {});
});

test("regulation: a card takes its set's Block unless the official updates give it another", () => {
  const block = (id: string) => cardBlock(index.get(id)!);
  assert.equal(block('OP06-001'), '2'); // OP-06 is Block 2
  assert.equal(block('OP01-001'), '1'); // OP-01 is Block 1
  assert.equal(block('OP03-008'), '4'); // listed as Block 4 whatever its printing
  assert.equal(block('OP09-119'), 'X'); // a Super Parallel Rare card number
  assert.equal(block('OP05-060'), '2'); // printed Block 2 while most of OP-05 is Block 1
  assert.equal(block('OP05-003'), '1');
  assert.equal(block('P-001'), '1'); // promotion cards take the Block printed on them
  assert.equal(block('P-101'), '4');
  assert.equal(block('P-038'), null); // not on the English card list
});

test('text list: export then import gives the same deck', () => {
  const deck = st01Deck();
  const text = formatDeckList(deck);
  assert.equal(text.split('\n')[0], '1xST01-001');
  assert.equal(text.split('\n')[1], '4xST01-002');
  const back = parseDeckList(text, index);
  assert.deepEqual(back.problems, []);
  assert.equal(back.leader, deck.leader);
  assert.deepEqual(
    [...back.main].sort((a, b) => a.cardId.localeCompare(b.cardId)),
    [...deck.main].sort((a, b) => a.cardId.localeCompare(b.cardId)),
  );
});

test('text list: other spellings import and bad lines are reported by line', () => {
  const { leader, main, problems } = parseDeckList(
    ['# my deck', '1 x ST01-001', '4 ST01-002 Usopp', 'st01-003', '2xOP99-999', 'Nami'].join('\r\n'),
    index,
  );
  assert.equal(leader, 'ST01-001');
  assert.deepEqual(main, [
    { cardId: 'ST01-002', count: 4 },
    { cardId: 'ST01-003', count: 1 },
  ]);
  assert.deepEqual(
    problems.map((p) => [p.line, p.reason]),
    [
      [5, 'No card OP99-999 in the card pool.'],
      [6, 'Not a card line; expected a count and a card number, as in 4xOP01-016.'],
    ],
  );
});

test('saved decks: a saved deck reads back, and an unreadable store reads as none', () => {
  const values = new Map<string, string>();
  const store = { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => void values.set(k, v) };
  assert.deepEqual(loadDecks(store), []);
  saveDecks(store, [st01Deck()]);
  assert.deepEqual(loadDecks(store), [st01Deck()]);
  values.set(STORAGE_KEY, '{not json');
  assert.deepEqual(loadDecks(store), []);
});

test('starter decks: each loads as a 50-card deck, legal in Extra, named after its product', () => {
  const starters = starterDecks(index);
  assert.ok(starters.length >= 14);
  assert.equal(starters[0]!.name, 'ST-01 Straw Hat Crew');
  for (const deck of starters) {
    assert.deepEqual(failing({ ...deck, regulation: 'extra' }), {}, deck.name);
  }
  // ST-02 as corrected by the official notice: 2 ST02-015 and 4 ST02-016.
  const st02 = starters.find((d) => d.id === 'starter-st02')!;
  assert.equal(st02.main.find((e) => e.cardId === 'ST02-015')?.count, 2);
  assert.equal(st02.main.find((e) => e.cardId === 'ST02-016')?.count, 4);
});

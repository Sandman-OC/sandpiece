// The card catalog the approved plan asks for: every card with its number,
// name, type, colours, cost, power, counter, Life, attribute, types, effect
// and trigger text, set code and name, rarity, alternate arts, image link,
// release date from the official product pages, block icon and ban list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog, effectGaps } from '../src/catalog/catalog.ts';
import { cards, engineCards } from '../src/catalog/pool.ts';
import { NO_FILTERS, filterCards } from '../src/catalog/filter.ts';
import { SETS, SETS_BY_RELEASE } from '../src/catalog/sets.ts';
import { parseSeriesPage } from '../scripts/fetch-official.ts';
import { indexCards } from '../src/deck/card-index.ts';
import type { OfficialCard } from '../src/sets/official-cards.ts';

const catalog = buildCatalog(cards);
const byId = new Map(catalog.map((c) => [c.id, c]));

test('the catalog holds one record for every card in the pool', () => {
  assert.equal(catalog.length, cards.length);
  assert.equal(new Set(catalog.map((c) => c.id)).size, cards.length);
});

test('every card carries its printed data and set', () => {
  for (const c of catalog) {
    assert.ok(c.name, `${c.id} has no name`);
    assert.ok(c.setName && c.setCode, `${c.id} has no set`);
    assert.ok(c.rarity, `${c.id} has no rarity`);
    assert.ok(c.printings.length >= 1 && c.printings[0]!.id === c.id, `${c.id} lacks its base printing`);
    if (c.type === 'don') continue;
    assert.ok(c.colors.length > 0, `${c.id} has no colour`);
    assert.ok(/^(https:\/\/|\/card-images\/)/.test(c.imageUrl), `${c.id} has no image link`);
    if (c.type === 'leader') assert.ok(c.life !== null && c.power !== null, `${c.id} lacks Life or power`);
    if (c.type === 'character') assert.ok(c.cost !== null && c.power !== null, `${c.id} lacks cost or power`);
    if (c.type === 'event' || c.type === 'stage') assert.ok(c.cost !== null, `${c.id} lacks a cost`);
  }
});

test('a card reads as printed: OP01-016 Nami', () => {
  const nami = byId.get('OP01-016')!;
  assert.equal(nami.name, 'Nami');
  assert.equal(nami.type, 'character');
  assert.deepEqual(nami.colors, ['red']);
  assert.equal(nami.cost, 1);
  assert.equal(nami.power, 2000);
  assert.equal(nami.counter, 2000);
  assert.deepEqual(nami.attributes, ['special']);
  assert.deepEqual(nami.types, ['Straw Hat Crew']);
  assert.equal(nami.setCode, 'OP-01');
  assert.equal(nami.setName, 'BOOSTER PACK -ROMANCE DAWN- [OP-01]');
  assert.ok(nami.printings.some((p) => p.variant === 'Alternate Art'));
});

test('release dates come from the official product listing', () => {
  // Dates as the English product pages give them.
  assert.equal(byId.get('OP01-001')!.releaseDate, '2022-12-02');
  assert.equal(byId.get('ST15-001')!.releaseDate, '2024-10-25');
  assert.equal(byId.get('EB01-003')!.releaseDate, '2024-05-03');
  for (const c of catalog) {
    const set = SETS.find((s) => s.id === c.setId);
    assert.ok(set, `${c.id} is in set ${c.setId}, which sets.ts does not list`);
    if (set.releaseDate && set.products.length === 1) assert.equal(c.releaseDate, set.releaseDate, c.id);
  }
});

test('promotion cards have no single release date', () => {
  assert.equal(byId.get('P-001')!.releaseDate, null);
});

// Asked later: the app names sets by code (OP-01, ST-05), not by the dates
// they came out, so the card browser's Released filter is a span of sets.
test('the Released filter is a span of set codes in release order', () => {
  // ST-01 to ST-04 came out with OP-01, ST-05 next, then OP-02 with ST-06.
  assert.deepEqual(
    SETS_BY_RELEASE.slice(0, 8).map((s) => s.code),
    ['OP-01', 'ST-01', 'ST-02', 'ST-03', 'ST-04', 'ST-05', 'OP-02', 'ST-06'],
  );
  assert.ok(!SETS_BY_RELEASE.some((s) => s.code === 'P'), 'promotion cards have no release to place them by');
  const setsIn = (from: string, to: string) =>
    [...new Set(filterCards(catalog, { ...NO_FILTERS, releasedFrom: from, releasedTo: to }).map((c) => c.setId))].sort();
  assert.deepEqual(setsIn('OP01', 'OP02'), ['OP01', 'OP02', 'ST01', 'ST02', 'ST03', 'ST04', 'ST05']);
  assert.deepEqual(setsIn('ST05', 'ST05'), ['ST05']);
  assert.deepEqual(setsIn('ST38', ''), ['ST38']);
});

test('a [Trigger] written inside the effect text is split out', () => {
  // EB01-010's engine record keeps its [Trigger] inside the effect text.
  const card = byId.get('EB01-010')!;
  assert.ok(card.triggerText);
  assert.ok(card.effectText && !card.effectText.includes('[Trigger]'));
});

test('banned cards and banned pairs are marked', () => {
  assert.deepEqual(byId.get('OP03-040')!.banned?.since, '2025-08-30');
  assert.equal(byId.get('OP01-016')!.banned, null);
  assert.deepEqual(byId.get('OP11-040')!.bannedWith.sort(), ['OP08-069', 'OP11-067']);
  assert.deepEqual(byId.get('OP11-067')!.bannedWith, ['OP11-040']);
});

test('block icons and EB-04 release dates come from the official card list when fetched', () => {
  const withList = buildCatalog(cards, {
    fetchedAt: '2026-12-20',
    series: {
      569101: [{ id: 'OP01-016', block: '1' }, { id: 'OP01-016_p1', block: '1' }],
      569115: [{ id: 'EB04-001', block: '4' }],
    },
  });
  const nami = withList.find((c) => c.id === 'OP01-016')!;
  assert.equal(nami.block, '1');
  assert.equal(nami.printings.find((p) => p.id === 'OP01-016_p1')!.block, '1');
  assert.equal(nami.printings[0]!.officialImageUrl, 'https://en.onepiece-cardgame.com/images/cardlist/card/OP01-016.png');
  // EB04-001 listed in OP15-EB04 takes that product's date, not OP14-EB04's.
  assert.equal(withList.find((c) => c.id === 'EB04-001')!.releaseDate, '2026-04-03');
  assert.equal(byId.get('OP01-016')!.block, null);
});

test('the official card list page is read for each printing and its block icon', () => {
  // The markup of two entries as the official series page writes them, card text left out.
  const page = `
    <dl class="modalCol" id="ST15-001">
      <div class="col2"><div class="color"><h3>Color</h3>Red</div>
      <div class="block"><h3>Block<br class="spInline"> icon</h3>3</div></div>
    </dl>
    <dl class="modalCol" id="OP02-008_r1">
      <div class="col2"><div class="color"><h3>Color</h3>Red</div>
      <div class="block"><h3>Block<br class="spInline"> icon</h3>1</div></div>
    </dl>`;
  assert.deepEqual(parseSeriesPage(page), [
    { id: 'ST15-001', block: '3' },
    { id: 'OP02-008_r1', block: '1' },
  ]);
});

test('cards whose text the engine does not run are listed, placeholder text left out', () => {
  // TCG Engines writes "NULL" or "-" as the text of cards with no effect;
  // those are not gaps. What is left at this pin is the event-only Leader,
  // whose text is a tournament eligibility rule.
  assert.deepEqual(
    effectGaps(engineCards).map((c) => c.id),
    ['EVENT-LEADER-MONKEY-D-LUFFY'],
  );
});

// Asked: the Tournament Pack Vol. 3 art of ST01-007 Nami was missing from the
// card list, as were the other official printings TCG Engines does not list.
test('printings on the official card list that the engine lacks are added, named by product', () => {
  // ST01-007's six printings as the official list's series pages give them,
  // text left out. The engine holds only ST01-007 and ST01-007_p3.
  const nami = (id: string, obtainedFrom: string, rarity = 'C'): OfficialCard => ({
    id, cardId: 'ST01-007', name: 'Nami', rarity, category: 'CHARACTER', cost: 1, life: null, power: 1000,
    counter: 1000, colors: ['Red'], attributes: ['Special'], types: ['Straw Hat Crew'], effect: null, trigger: null,
    imageUrl: `https://en.onepiece-cardgame.com/images/cardlist/card/${id}.png`, obtainedFrom,
  });
  const withPrintings = buildCatalog(cards, null, {
    fetchedAt: '2026-12-21',
    series: {
      569001: [nami('ST01-007', '-Straw Hat Crew-[ST-01]')],
      569106: [nami('ST01-007_p3', '-WINGS OF THE CAPTAIN-[OP06]', 'TR')],
      569801: [nami('ST01-007_p1', 'Premium Card Collection -FILM RED Edition-')],
      569901: [nami('ST01-007_p2', 'Tournament Pack Vol.3'), nami('ST01-007_p4', '2025 NEW YEAR EVENT'), nami('ST01-007_p5', '2025 NEW YEAR EVENT')],
    },
  });
  const card = withPrintings.find((c) => c.id === 'ST01-007')!;
  assert.deepEqual(
    card.printings.map((p) => p.id),
    ['ST01-007', 'ST01-007_p3', 'ST01-007_p1', 'ST01-007_p2', 'ST01-007_p4', 'ST01-007_p5'],
  );
  const p2 = card.printings.find((p) => p.id === 'ST01-007_p2')!;
  assert.deepEqual(
    { setId: p2.setId, rarity: p2.rarity, variant: p2.variant, imageUrl: p2.imageUrl },
    { setId: 'P', rarity: 'C', variant: 'Tournament Pack Vol.3', imageUrl: '/card-images/ST01-007_p2.png' },
  );
  // A printing in another product, with no set of its own, keeps the card's set.
  assert.deepEqual(
    card.printings.filter((p) => p.id === 'ST01-007_p1').map((p) => [p.setId, p.variant]),
    [['ST01', 'Premium Card Collection -FILM RED Edition-']],
  );
  // A deck list naming the Tournament Pack art lands on the card.
  assert.equal(indexCards(withPrintings).get('ST01-007_p2')?.id, 'ST01-007');
  assert.equal(byId.get('ST01-007')!.printings.length, 2, "without the official list, only the engine's printings");
});

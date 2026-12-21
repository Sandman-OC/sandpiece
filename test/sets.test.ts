// The missing-sets part of the approved plan: the English cards released after
// the pinned TCG Engines commit (EB-05, ST-37, ST-38, OP-18 and new promotion
// cards) are in the pool with their data and set code, reprints included,
// while their text and images come from the official card list at build time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getCard } from '@tcg/op-cards';
import { buildCatalog } from '../src/catalog/catalog.ts';
import { cards, engineCards } from '../src/catalog/pool.ts';
import { setById } from '../src/catalog/sets.ts';
import { definitions } from '../src/sets/cards/index.ts';
import { newCards } from '../src/sets/index.ts';
import { parseCardEntries, type OfficialCards } from '../src/sets/official-cards.ts';
import { reprints } from '../src/sets/reprints.ts';
import { buildDeck, validateDeck } from '../src/engine/decks.ts';

// Counted on the official English card list in December 2026: base card
// numbers each product lists that the pinned engine lacks.
const NEW_CARDS_PER_SET = { OP18: 119, EB05: 61, ST37: 17, ST38: 17, P: 4 };

test('every card released after the engine pin is in the pool, once', () => {
  const perSet: Record<string, number> = {};
  for (const card of newCards) perSet[card.setId] = (perSet[card.setId] ?? 0) + 1;
  assert.deepEqual(perSet, NEW_CARDS_PER_SET);
  assert.equal(cards.length, engineCards.length + newCards.length);
  assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
});

test('the engine looks the new cards up like its own', () => {
  const card = getCard('ST38-001');
  assert.equal(card.name, 'Mr.0(Crocodile)');
  assert.equal(card.cardType, 'leader');
  assert.equal(getCard('ST38-001_p1').id, 'ST38-001', 'an alternate art resolves to its card');
});

test('every new card carries its set code, and each set its English release date', () => {
  const dates: Record<string, string | null> = {};
  for (const card of newCards) {
    const set = setById(card.setId);
    assert.ok(set, `${card.id} has no set record`);
    dates[set.code] = set.releaseDate;
    for (const p of card.printings) assert.ok(setById(p.setCode), `${p.id} names an unknown set ${p.setCode}`);
  }
  // From each product's official page.
  assert.deepEqual(dates, { 'EB-05': '2026-10-30', 'OP-18': '2026-11-20', P: null, 'ST-37': '2026-12-18', 'ST-38': '2026-12-18' });
});

test('reprints in the new products count for the product they came out in', () => {
  const card = cards.find((c) => c.id === 'OP17-119')!;
  const later = card.printings.filter((p) => p.setCode === 'OP18').map((p) => p.id);
  assert.deepEqual(later, ['OP17-119_p2', 'OP17-119_p3']);
  assert.equal(card.printings[0]!.setCode, 'OP17', 'the first printing keeps its own set');
  for (const r of reprints) assert.ok(['OP18', 'EB05'].includes(r.setId), `${r.printing} came out in ${r.setId}`);
});

test('a deck can be built around a new Leader and passes the deck rules', () => {
  const deck = buildDeck('ST38-001', 1);
  const result = validateDeck(deck);
  assert.equal(result.valid, true, JSON.stringify(result.rules.filter((r) => !r.passed)));
});

test('the definition files hold no card text, only the effect in the engine format', () => {
  for (const def of definitions) {
    assert.equal('effect' in def, false, `${def.id} keeps effect text`);
    assert.equal('trigger' in def, false, `${def.id} keeps trigger text`);
  }
});

test('the official card list is read for printed numbers, text and image', () => {
  // The markup of one Character as the official series page writes it, with
  // the card text shortened; the dash is how the list prints a 0.
  const page = `
    <dl class="modalCol" id="EB05-011_p1">
      <dt><div class="infoCol"><span>EB05-011</span> | <span>C</span> | <span>CHARACTER</span></div>
      <div class="cardName">Otohime</div></dt>
      <dd><div class="frontCol"><img class="lazy" src="/images/cardlist/dummy.gif" data-src="../images/cardlist/card/EB05-011_p1.png?261124" alt="Otohime"></div>
      <div class="backCol">
        <div class="col2"><div class="cost"><h3>Cost</h3>1</div>
        <div class="attribute"><h3>Attribute</h3><div class="attrIcon"><img src="/images/cardlist/attribute/ico_type05.png" alt="Wisdom"><i>Wisdom</i></div></div></div>
        <div class="col2"><div class="power"><h3>Power</h3>-</div><div class="counter"><h3>Counter</h3>2000</div></div>
        <div class="col2"><div class="color"><h3>Color</h3>Green</div><div class="block"><h3>Block<br class="spInline"> icon</h3>5</div></div>
        <div class="feature"><h3>Type</h3>Merfolk/Fish-Man Island</div>
        <div class="text"><h3>Effect</h3>[On Play] Draw 1 card.<br>[Blocker]</div>
        <div class="trigger"><h3>Trigger</h3>[Trigger] Draw 1 card.</div>
        <div class="getInfo"><h3>Information Obtained</h3>EXTRA BOOSTER -ONE PIECE HEROINES EDITION vol.2- [EB-05]  <div class="getInfoBtnCol"></div></div>
      </div></dd>
    </dl>`;
  assert.deepEqual(parseCardEntries(page), [
    {
      id: 'EB05-011_p1',
      cardId: 'EB05-011',
      name: 'Otohime',
      rarity: 'C',
      category: 'CHARACTER',
      cost: 1,
      life: null,
      power: 0,
      counter: 2000,
      colors: ['Green'],
      attributes: ['Wisdom'],
      types: ['Merfolk', 'Fish-Man Island'],
      effect: '[On Play] Draw 1 card.\n[Blocker]',
      trigger: '[Trigger] Draw 1 card.',
      imageUrl: 'https://en.onepiece-cardgame.com/images/cardlist/card/EB05-011_p1.png',
      obtainedFrom: 'EXTRA BOOSTER -ONE PIECE HEROINES EDITION vol.2- [EB-05]',
    },
  ]);
});

// Needs npm run fetch:official, as the build and the card content check do.
const CACHE = '.cache/official-cards.json';

test('the catalog shows a new card with the official text, set code and release date', () => {
  const official = JSON.parse(readFileSync(CACHE, 'utf8')) as OfficialCards;
  const listed = Object.values(official.series).flat().find((c) => c.id === 'ST38-001')!;
  const card = buildCatalog(cards, null, official).find((c) => c.id === 'ST38-001')!;
  assert.equal(card.effectText, listed.effect);
  assert.equal(card.setCode, 'ST-38');
  assert.equal(card.releaseDate, '2026-12-18');
  assert.equal(card.life, 4);
});

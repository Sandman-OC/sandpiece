// Pro's knowledge of the field, as the approved plan for a stronger Pro asks
// (part 2): guesses at the other player's hidden cards are dealt from the
// tournament lists for their Leader, picked by how well each explains the
// cards seen, with today's Leader-colour guess as the fallback; and the
// seat's memory keeps public facts such as a card a search revealed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRandomAPI } from '@tcg/engine-core';
import { createMatch, type Match } from '../src/engine/adapter.ts';
import { buildDeck } from '../src/engine/decks.ts';
import { playOut } from '../src/engine/playout.ts';
import { canSee, HIDDEN_CARD, seatView } from '../src/engine/seat-view.ts';
import { buildField, pickList, savedField } from '../src/bots/field.ts';
import { BotMemory } from '../src/bots/host.ts';
import { fillHidden } from '../src/bots/sample.ts';
import { fieldDecks, gauntletDecks } from '../src/arena/decks.ts';
import { fieldLists, fieldMeta } from '../src/field/index.ts';
import { checkDeck } from '../src/deck/index.ts';
import { nodeCardIndex } from '../src/mods/node.ts';

const count = (ids: readonly string[]) => ids.reduce((m, id) => m.set(id, (m.get(id) ?? 0) + 1), new Map<string, number>());

/** Two saved lists of one Leader, and the cards the first runs and the second does not. */
function differingLists() {
  for (const a of fieldLists) {
    for (const b of fieldLists) {
      if (a === b || a.leader !== b.leader) continue;
      const only = Object.keys(a.cards).filter((id) => !b.cards[id] && a.cards[id]! >= 2);
      if (only.length >= 2) return { a, b, only };
    }
  }
  throw new Error('No Leader in the saved field has two lists differing by two cards.');
}

test('a guess picks the list that explains the copies seen, not one missing them', () => {
  const { a, b, only } = differingLists();
  const field = buildField([a, b]);
  const seen = new Map(only.slice(0, 2).map((id) => [id, 2]));
  const random = createRandomAPI('field-pick');
  const listA = Object.entries(a.cards).flatMap(([id, n]) => Array<string>(n).fill(id));
  for (let i = 0; i < 50; i++) {
    assert.deepEqual(pickList(field, a.leader, seen, () => random.random()), listA, `draw ${i} picked the other list`);
  }
});

/** A seeded game between two saved lists, stopped a few turns in. */
function listGame(): Match {
  const [one, two] = fieldDecks().filter((d, i, all) => all.findIndex((e) => e.deck.leader === d.deck.leader) === i);
  const seed = 'field';
  const start = createMatch({ seed, firstPlayer: 'south', players: { south: one!.deck, north: two!.deck } });
  return playOut(start, { seed, maxMoves: 200, until: (m) => m.state.turnNumber >= 6 }).match;
}

test("with the field, the other player's guessed cards come from one of their Leader's lists less what was seen", () => {
  const match = listGame();
  const view = seatView(match, 'south');
  const lists = savedField().get(match.state.players.north.leaderCardId)!;
  assert.ok(lists.length > 0);
  const guess = fillHidden(view, 'with-field', undefined, { field: savedField() });
  const north = Object.values(guess.cards).filter((c) => c.owner === 'north' && c.zone !== 'leader');
  assert.ok(north.every((c) => c.cardId !== HIDDEN_CARD));
  const shown = count(north.filter((c) => canSee('south', match.state.cards[c.instanceId]!)).map((c) => c.cardId));
  const dealt = count(north.filter((c) => !canSee('south', match.state.cards[c.instanceId]!)).map((c) => c.cardId));
  // Some list, less the copies shown, holds every card dealt.
  const fits = lists.some((list) => {
    const left = count(list);
    for (const [id, n] of shown) left.set(id, (left.get(id) ?? 0) - n);
    return [...dealt].every(([id, n]) => (left.get(id) ?? 0) >= n);
  });
  assert.ok(fits, 'the dealt cards fit no list of the Leader');
});

test("a Leader the field has no list for is guessed by today's Leader-colour guess", () => {
  // Zoro (ST01-001) against Crocodile (ST03-001), starter Leaders no recent event plays.
  const seed = 'fallback';
  const start = createMatch({ seed, players: { south: buildDeck('ST01-001', seed), north: buildDeck('ST03-001', seed) } });
  assert.equal(savedField().has('ST03-001'), false);
  const match = playOut(start, { seed, maxMoves: 120 }).match;
  const view = seatView(match, 'south');
  assert.deepEqual(fillHidden(view, 'g', undefined, { field: savedField() }), fillHidden(view, 'g'));
});

test("a card the other player's search revealed stays known in their hand, and the guess keeps it", () => {
  // Seeded random games between saved lists, each stopped once north has
  // revealed a card with a search and kept it in hand.
  const searchedToHand = (m: Match) =>
    m.state.logHistory.find(
      (e) =>
        e.visibility === 'public' &&
        / reveals .* and adds it to their hand/.test(e.message) &&
        m.state.cards[e.targetIds[0]!]?.owner === 'north' &&
        m.state.cards[e.targetIds[0]!]?.zone === 'hand',
    )?.targetIds[0];
  const decks = fieldDecks();
  for (const [i, deck] of decks.entries()) {
    const seed = `reveal:${i}`;
    const start = createMatch({ seed, players: { south: decks[0]!.deck, north: deck.deck } });
    const match = playOut(start, { seed, maxMoves: 150, until: (m) => searchedToHand(m) !== undefined }).match;
    const id = searchedToHand(match);
    if (!id) continue;
    const cardId = match.state.cards[id]!.cardId;
    const view = seatView(match, 'south');
    assert.equal(view.state.cards[id]!.cardId, HIDDEN_CARD, 'the view hides the hand card');
    const revealed = new BotMemory().revealed(match, 'south');
    assert.equal(revealed[id], cardId);
    assert.equal(fillHidden(view, 'kept', undefined, { revealed }).cards[id]!.cardId, cardId);
    return;
  }
  assert.fail('no saved list revealed a card to its hand by a search in its seeded game');
});

test('the gauntlet is one legal saved list for each of the most played Leaders', () => {
  const gauntlet = gauntletDecks();
  assert.ok(gauntlet.length >= 2);
  const leaders = gauntlet.map((d) => d.deck.leader);
  assert.equal(new Set(leaders).size, leaders.length);
  const order = fieldMeta.leaders.map((l) => l.leader).filter((l) => fieldLists.some((x) => x.leader === l));
  assert.deepEqual(leaders, order.slice(0, gauntlet.length));
  for (const d of gauntlet) {
    const main = [...count(d.deck.main)].map(([cardId, n]) => ({ cardId, count: n }));
    const deck = { id: d.key, name: d.name, leader: d.deck.leader, main };
    assert.deepEqual(checkDeck(deck, nodeCardIndex()).rules.filter((r) => !r.passed), [], d.name);
  }
});

// OP18-097 Abyss Pentagram, Stage. What its printed text promises:
// - while its player's Leader has the Celestial Dragons type, Holy Knights of God and
//   Five Elders Character cards of cost 2 or more cost 1 less to play from hand;
// - when played, its player draws a card and trashes the top 2 cards of their deck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const PENTAGRAM = 'OP18-097';
const GUNKO_LEADER = 'OP18-060'; // Celestial Dragons Leader
const KILLINGHAM = 'OP18-083'; // Holy Knights of God, cost 5
const SATURN = 'OP13-083'; // Five Elders, cost 4
const CERBERUS = 'OP18-085'; // Holy Knights of God, cost 1
const FRANKY = 'ST01-010'; // cost 4, untyped
const KAROO = 'ST01-003';
const VIVI = 'ST01-009';
const ROBIN = 'ST01-008';

function donSpentOn(card: string, leaderCardId?: string) {
  const engine = OnePieceTestEngine.create(
    { ...(leaderCardId && { leaderCardId }), stage: PENTAGRAM, hand: [card], activeDon: 10 },
    {},
  );
  engine.play(card, 'south');
  return engine.getView('south').players.south.restedDon;
}

test('OP18-097 makes Holy Knights of God and Five Elders Characters cost 1 less with a Celestial Dragons Leader', () => {
  assert.equal(donSpentOn(KILLINGHAM, GUNKO_LEADER), 4, 'cost 5 Killingham for 4');
  assert.equal(donSpentOn(SATURN, GUNKO_LEADER), 3, 'cost 4 Saturn for 3');
  assert.equal(donSpentOn(CERBERUS, GUNKO_LEADER), 1, 'a cost 1 card is not reduced');
  assert.equal(donSpentOn(FRANKY, GUNKO_LEADER), 4, 'an untyped card is not reduced');
});

test('OP18-097 reduces nothing for a Leader without the Celestial Dragons type', () => {
  assert.equal(donSpentOn(KILLINGHAM), 5);
});

test('OP18-097 draws 1 and trashes the top 2 of the deck when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [PENTAGRAM], deck: [KAROO, VIVI, FRANKY, ROBIN], activeDon: 1 }, {});
  engine.play(PENTAGRAM, 'south');

  const south = engine.getView('south').players.south;
  assert.equal(south.stage?.cardId, PENTAGRAM);
  assert.deepEqual(south.hand.map((c) => c.cardId), [KAROO], 'drew the top card');
  assert.deepEqual(south.trash.map((c) => c.cardId), [VIVI, FRANKY], 'the next two were trashed');
  assert.equal(south.deckCount, 1);
  assert.equal(engine.getState().capabilityHistory.length, 0);
});

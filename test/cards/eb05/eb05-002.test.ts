// EB05-002 Doll, Character. What its printed text promises: on play, its
// player looks at the top 5 cards of their deck, may add up to 2 Navy cards
// with a cost of 2 or more to hand, puts the rest at the bottom of the deck,
// and then trashes 1 card from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const DOLL = 'EB05-002';
const GROUNT = 'EB02-042'; // Navy, cost 6
const JONATHAN = 'EB02-043'; // Navy, cost 7
const KOMILLE = 'OP02-097'; // Navy, cost 1
const ICE_AGE = 'OP02-117'; // Navy Event, cost 1
const MOUNTAIN_GOD = 'EB01-018'; // not Navy, cost 5
const FILLER = 'OP13-013';

type Seat = 'south' | 'north';
const board = (engine: OnePieceTestEngine, seat: Seat) => engine.getView(seat).players[seat];

function prompt(engine: OnePieceTestEngine, seat: Seat) {
  const decision = engine.getView(seat).decisions.find((d) => d.kind !== 'chooseAction');
  assert.ok(decision, `${seat} is asked to choose`);
  return decision;
}

function offered(engine: OnePieceTestEngine, seat: Seat): string[] {
  const step = prompt(engine, seat).steps[0];
  assert.ok(step && 'candidates' in step, 'a pick of cards is asked for');
  return step.candidates.filter((c) => c.legal !== false).map((c) => c.ref.id);
}

function pick(engine: OnePieceTestEngine, seat: Seat, selectedIds: string[]) {
  engine.exec({ type: 'resolvePrompt', seat, promptId: prompt(engine, seat).id, selectedIds });
}

test('EB05-002 adds up to 2 Navy cards of cost 2 or more from the top 5, puts the rest at the bottom, then trashes 1', () => {
  const engine = OnePieceTestEngine.create(
    {
      hand: [DOLL],
      deck: [GROUNT, KOMILLE, JONATHAN, MOUNTAIN_GOD, ICE_AGE, FILLER, FILLER],
      activeDon: 1,
    },
    {},
  );
  const grount = engine.findCardInZone('south', 'deck', GROUNT);
  const jonathan = engine.findCardInZone('south', 'deck', JONATHAN);

  engine.play(DOLL, 'south');
  const choices = offered(engine, 'south');
  assert.ok(choices.includes(grount) && choices.includes(jonathan), 'both Navy cards of cost 2 or more are offered');
  for (const id of [KOMILLE, ICE_AGE, MOUNTAIN_GOD]) {
    assert.ok(!choices.includes(engine.findCardInZone('south', 'deck', id)), `${id} is not offered`);
  }
  pick(engine, 'south', [grount, jonathan]);
  assert.equal(prompt(engine, 'south').kind, 'orderItems', 'the rest are put at the bottom in an order of its choice');
  pick(engine, 'south', offered(engine, 'south'));

  const handIds = () => board(engine, 'south').hand.map((c) => c.instanceId);
  assert.ok(handIds().includes(grount) && handIds().includes(jonathan), 'both are added to hand');
  const deck = engine.getState().players.south.deck.map((id) => engine.getState().cards[id]!.cardId);
  assert.deepEqual(deck.slice(0, 2), [FILLER, FILLER], 'the untaken cards left the top');
  assert.deepEqual(new Set(deck.slice(2)), new Set([KOMILLE, MOUNTAIN_GOD, ICE_AGE]), 'and went to the bottom');

  pick(engine, 'south', [grount]);
  assert.equal(board(engine, 'south').hand.length, 1, 'one of the two is trashed');
  assert.ok(board(engine, 'south').trash.some((c) => c.instanceId === grount));
});

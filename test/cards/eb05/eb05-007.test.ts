// EB05-007 Monet, Character. What its printed text promises:
// - on play, its player may reveal 3 cards from hand that are each an Event
//   or Punk Hazard type to draw 1;
// - at the end of its player's turn it gains +5000 power until the end of
//   the opponent's next End Phase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const MONET = 'EB05-007';
const RADICAL_BEAM = 'OP01-029'; // Event
const RAFFLESIA = 'OP01-028'; // Event
const SHUT_UP = 'EB01-009'; // Event
const MOCHA = 'OP01-081'; // Punk Hazard Character
const MOUNTAIN_GOD = 'EB01-018'; // neither

type Seat = 'south' | 'north';
const board = (engine: OnePieceTestEngine, seat: Seat) => engine.getView(seat).players[seat];
const powerOf = (engine: OnePieceTestEngine, seat: Seat, id: string) =>
  board(engine, seat).characters.find((c) => c?.instanceId === id)?.power;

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

test('EB05-007 may reveal 3 Event or Punk Hazard cards from hand to draw 1 when played', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [MONET, RADICAL_BEAM, RAFFLESIA, SHUT_UP, MOCHA, MOUNTAIN_GOD], deck: 10, activeDon: 2 },
    {},
  );
  const reveal = [RADICAL_BEAM, RAFFLESIA, MOCHA].map((id) => engine.findCardInZone('south', 'hand', id));
  const shutUp = engine.findCardInZone('south', 'hand', SHUT_UP);
  const mountainGod = engine.findCardInZone('south', 'hand', MOUNTAIN_GOD);

  engine.play(MONET, 'south');
  engine.acceptLeadingOptional('south');
  const choices = offered(engine, 'south');
  assert.deepEqual(new Set(choices), new Set([...reveal, shutUp]), 'Events and the Punk Hazard Mocha can be revealed');
  assert.ok(!choices.includes(mountainGod), 'Mountain God cannot');
  pick(engine, 'south', reveal);

  assert.equal(board(engine, 'south').deckCount, 9, 'draws 1');
  assert.equal(board(engine, 'south').hand.length, 6, 'the revealed cards stay in hand');
});

test('EB05-007 draws nothing with only 2 matching cards in hand', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [MONET, RADICAL_BEAM, MOCHA, MOUNTAIN_GOD], deck: 10, activeDon: 2 },
    {},
  );
  engine.play(MONET, 'south');
  if (engine.hasPendingChoice('south')) engine.acceptLeadingOptional('south');
  assert.equal(engine.hasPendingChoice('south'), false);
  assert.equal(board(engine, 'south').deckCount, 10, 'no draw');
});

test('EB05-007 gains +5000 at the end of its player\'s turn until the end of the opponent\'s next turn', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: MONET, playedOnTurn: 0 }], deck: 10 },
    { deck: 10 },
  );
  const monet = engine.findCardInZone('south', 'character', MONET);
  assert.equal(powerOf(engine, 'south', monet), 1000);
  engine.endTurn('south');
  assert.equal(engine.getState().activeSeat, 'north');
  assert.equal(powerOf(engine, 'south', monet), 6000, '+5000 through the opponent turn');
  engine.endTurn('north');
  assert.equal(powerOf(engine, 'south', monet), 1000, 'gone after the opponent End Phase');
});

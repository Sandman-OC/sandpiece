// EB05-004 Baby 5, Character. What its printed text promises:
// - on play, its player may reveal 2 Event cards from hand to draw 2;
// - when it is K.O.'d, its player may play up to 1 Character card with 6000
//   power or less from hand, rested.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const BABY_5 = 'EB05-004';
const RADICAL_BEAM = 'OP01-029'; // Event
const RAFFLESIA = 'OP01-028'; // Event
const SHUT_UP = 'EB01-009'; // Event
const KOMEI = 'EB02-034'; // Character, 6000 power, no effect
const MOUNTAIN_GOD = 'EB01-018'; // Character, 7000 power, no effect
const DON_ACCINO = 'EB02-004'; // Character, 10000 power, no effect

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

test('EB05-004 may reveal 2 Events from hand to draw 2 when played', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [BABY_5, RADICAL_BEAM, RAFFLESIA, SHUT_UP, MOUNTAIN_GOD], deck: 10, activeDon: 4 },
    {},
  );
  const beam = engine.findCardInZone('south', 'hand', RADICAL_BEAM);
  const rafflesia = engine.findCardInZone('south', 'hand', RAFFLESIA);
  const shutUp = engine.findCardInZone('south', 'hand', SHUT_UP);

  engine.play(BABY_5, 'south');
  engine.acceptLeadingOptional('south');
  assert.deepEqual(new Set(offered(engine, 'south')), new Set([beam, rafflesia, shutUp]), 'only Events can be revealed');
  pick(engine, 'south', [beam, rafflesia]);

  assert.equal(board(engine, 'south').deckCount, 8, 'draws 2');
  const hand = board(engine, 'south').hand.map((c) => c.instanceId);
  assert.ok(hand.includes(beam) && hand.includes(rafflesia), 'the revealed Events stay in hand');
  assert.equal(hand.length, 6);
});

test('EB05-004 draws nothing on play with only 1 Event in hand', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [BABY_5, RADICAL_BEAM, MOUNTAIN_GOD], deck: 10, activeDon: 4 },
    {},
  );
  engine.play(BABY_5, 'south');
  if (engine.hasPendingChoice('south')) engine.acceptLeadingOptional('south');
  assert.equal(engine.hasPendingChoice('south'), false, 'the cost cannot be paid');
  assert.equal(board(engine, 'south').deckCount, 10, 'no draw');
});

test('EB05-004 plays a Character of 6000 power or less from hand rested when K.O.d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: BABY_5, rested: true }], hand: [KOMEI, MOUNTAIN_GOD], deck: 10 },
    { character: [{ cardId: DON_ACCINO, playedOnTurn: 0 }], deck: 10 },
    { activeSeat: 'north' },
  );
  const komei = engine.findCardInZone('south', 'hand', KOMEI);
  const mountainGod = engine.findCardInZone('south', 'hand', MOUNTAIN_GOD);

  engine.asNorth().attack(DON_ACCINO, engine.findCardInZone('south', 'character', BABY_5));
  engine.asSouth().chooseCounter();
  assert.ok(board(engine, 'south').trash.some((c) => c.cardId === BABY_5), 'Baby 5 was K.O.d');

  const choices = offered(engine, 'south');
  assert.deepEqual(choices, [komei], 'the 7000 power Mountain God is not offered');
  assert.ok(!choices.includes(mountainGod));
  pick(engine, 'south', [komei]);

  const played = board(engine, 'south').characters.find((c) => c?.instanceId === komei);
  assert.ok(played, 'Komei is on the field');
  assert.equal(played.rested, true, 'played rested');
});

// EB05-030 Take Care, Everybody., Event. What its printed text promises:
// - [Main]: if its player's Leader is Nami, up to 1 Character with a cost of
//   5 or less, on either side, returns to its owner's hand;
// - [Counter]: its player draws 1 and up to 1 of their Leader or Characters
//   gains +1000 power during this turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const TAKE_CARE = 'EB05-030';
const NAMI_LEADER = 'OP03-040';
const OTHER_LEADER = 'OP13-001';
const DOMA = 'EB01-005'; // cost 1, no effect
const MOUNTAIN_GOD = 'EB01-018'; // cost 5, no effect
const CROCUS = 'EB01-041'; // cost 6, no effect
const SHINOBU = 'OP01-043'; // 5000 power, no effect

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

function mainSetup(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, hand: [TAKE_CARE], character: [DOMA], deck: 10, activeDon: 2 },
    { character: [MOUNTAIN_GOD, CROCUS], deck: 10 },
  );
  return {
    engine,
    doma: engine.findCardInZone('south', 'character', DOMA),
    mountainGod: engine.findCardInZone('north', 'character', MOUNTAIN_GOD),
    crocus: engine.findCardInZone('north', 'character', CROCUS),
  };
}

test('EB05-030 returns a Character of cost 5 or less to its owner\'s hand under a Nami Leader', () => {
  const { engine, doma, mountainGod, crocus } = mainSetup(NAMI_LEADER);
  engine.play(TAKE_CARE, 'south');
  const choices = offered(engine, 'south');
  assert.deepEqual(new Set(choices), new Set([doma, mountainGod]), 'either side, cost 5 or less');
  assert.ok(!choices.includes(crocus), 'the cost 6 Crocus is not offered');
  pick(engine, 'south', [mountainGod]);
  assert.ok(engine.getState().players.north.hand.includes(mountainGod));
});

test('EB05-030 returns nothing under a Leader other than Nami', () => {
  const { engine, mountainGod } = mainSetup(OTHER_LEADER);
  engine.play(TAKE_CARE, 'south');
  assert.equal(engine.hasPendingChoice('south'), false, 'nothing is offered');
  assert.ok(board(engine, 'north').characters.some((c) => c?.instanceId === mountainGod));
});

test('EB05-030 as a Counter draws 1 and gives the Leader +1000 until the end of the turn', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [TAKE_CARE], life: 4, deck: 10, activeDon: 2 },
    { character: [{ cardId: SHINOBU, playedOnTurn: 0 }], deck: 10 },
    { activeSeat: 'north' },
  );
  const leader = engine.leader('south');
  engine.asNorth().attack(SHINOBU, leader);
  engine.asSouth().chooseCounter(TAKE_CARE);
  assert.equal(engine.getState().players.south.deck.length, 9, '1 card is drawn');
  pick(engine, 'south', [leader]);
  assert.equal(board(engine, 'south').lifeCount, 4, 'the 6000 power Leader is not hit by 5000');
  assert.equal(board(engine, 'south').leader.power, 6000, 'the boost outlasts the battle');
  engine.endTurn('north');
  assert.equal(board(engine, 'south').leader.power, 5000, 'and ends with the turn');
});

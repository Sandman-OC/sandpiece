// EB05-031 Vinsmoke Reiju, Character. What its printed text promises:
// - when played, its player may return 1 DON!! to the DON!! deck; if their
//   Leader has The Vinsmoke Family type, they trash the top 10 cards of their
//   deck;
// - as an Activate: Main, its player may trash it; if the opponent has a
//   Character with 8000 base power or more, they add up to 4 DON!! from the
//   DON!! deck as active.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const REIJU = 'EB05-031';
const VINSMOKE_LEADER = 'OP12-041';
const OTHER_LEADER = 'OP13-001';
const CROCUS = 'EB01-041'; // 8000 base power, no effect
const MOUNTAIN_GOD = 'EB01-018'; // 7000 base power, no effect

type Seat = 'south' | 'north';
const board = (engine: OnePieceTestEngine, seat: Seat) => engine.getView(seat).players[seat];

function prompt(engine: OnePieceTestEngine, seat: Seat) {
  const decision = engine.getView(seat).decisions.find((d) => d.kind !== 'chooseAction');
  assert.ok(decision, `${seat} is asked to choose`);
  return decision;
}

function pick(engine: OnePieceTestEngine, seat: Seat, selectedIds: string[]) {
  engine.exec({ type: 'resolvePrompt', seat, promptId: prompt(engine, seat).id, selectedIds });
}

function answer(engine: OnePieceTestEngine, seat: Seat, optionId: string) {
  engine.exec({ type: 'resolvePrompt', seat, promptId: prompt(engine, seat).id, optionId });
}

// Reiju costs 4 of the 5 active DON!!; the 1 returned for its effect is one
// of the 4 it rested.
function playSetup(leaderCardId: string) {
  const engine = OnePieceTestEngine.create({ leaderCardId, hand: [REIJU], deck: 15, activeDon: 5, donDeckCount: 5 }, {});
  engine.play(REIJU, 'south');
  engine.acceptLeadingOptional('south');
  pick(engine, 'south', ['rested-don:0']);
  return engine;
}

test('EB05-031 returns 1 DON!! to trash the top 10 cards of the deck under a Vinsmoke Family Leader', () => {
  const engine = playSetup(VINSMOKE_LEADER);
  assert.equal(board(engine, 'south').restedDon, 3, '1 DON!! goes back to the DON!! deck');
  assert.equal(board(engine, 'south').donDeckCount, 6);
  assert.equal(engine.getState().players.south.deck.length, 5);
  assert.equal(board(engine, 'south').trash.length, 10);
});

test('EB05-031 trashes nothing from the deck under another Leader', () => {
  const engine = playSetup(OTHER_LEADER);
  assert.equal(board(engine, 'south').restedDon, 3, 'the DON!! is still returned');
  assert.equal(engine.getState().players.south.deck.length, 15);
  assert.equal(board(engine, 'south').trash.length, 0);
});

function activateSetup(opponentCharacter: string) {
  const engine = OnePieceTestEngine.create(
    { character: [REIJU], deck: 10, activeDon: 2 },
    { character: [opponentCharacter], deck: 10 },
  );
  const reiju = engine.findCardInZone('south', 'character', REIJU);
  engine.activateMain(REIJU, 'south');
  engine.acceptLeadingOptional('south');
  return { engine, reiju };
}

test('EB05-031 trashes itself to add up to 4 active DON!! while the opponent has an 8000 base power Character', () => {
  const { engine, reiju } = activateSetup(CROCUS);
  assert.ok(board(engine, 'south').trash.some((c) => c.instanceId === reiju), 'Reiju is trashed');
  const step = prompt(engine, 'south').steps[0];
  assert.ok(step && 'options' in step, 'a number of DON!! is asked for');
  assert.deepEqual(step.options.map((o) => o.id), ['0', '1', '2', '3', '4'], 'up to 4');
  answer(engine, 'south', '4');
  assert.equal(board(engine, 'south').activeDon, 6, '4 DON!! are added as active');
  assert.equal(board(engine, 'south').restedDon, 0);
});

test('EB05-031 adds no DON!! when the opponent\'s strongest Character has 7000 base power', () => {
  const { engine, reiju } = activateSetup(MOUNTAIN_GOD);
  assert.ok(board(engine, 'south').trash.some((c) => c.instanceId === reiju), 'Reiju is still trashed');
  assert.equal(engine.hasPendingChoice('south'), false, 'no number of DON!! is asked for');
  assert.equal(board(engine, 'south').activeDon, 2);
});

// EB05-028 Boa Hancock, Character. What its printed text promises: when
// played, if the opponent holds 9 or more cards, the opponent trashes 4 cards
// of their choice from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const HANCOCK = 'EB05-028';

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

test('EB05-028 makes an opponent holding 9 cards trash 4 of their choice', () => {
  const engine = OnePieceTestEngine.create({ hand: [HANCOCK], deck: 10, activeDon: 4 }, { hand: 9, deck: 10 });
  engine.play(HANCOCK, 'south');
  assert.equal(engine.hasPendingChoice('south'), false, 'the player of Hancock does not choose');
  const choices = offered(engine, 'north');
  assert.equal(choices.length, 9, 'the opponent chooses from their whole hand');
  pick(engine, 'north', choices.slice(0, 4));
  assert.equal(engine.getState().players.north.hand.length, 5);
  assert.deepEqual(new Set(board(engine, 'north').trash.map((c) => c.instanceId)), new Set(choices.slice(0, 4)));
});

test('EB05-028 does nothing while the opponent holds 8 cards', () => {
  const engine = OnePieceTestEngine.create({ hand: [HANCOCK], deck: 10, activeDon: 4 }, { hand: 8, deck: 10 });
  engine.play(HANCOCK, 'south');
  assert.equal(engine.hasPendingChoice('north'), false, 'the opponent is not asked');
  assert.equal(engine.getState().players.north.hand.length, 8);
  assert.equal(engine.getState().players.north.trash.length, 0);
});

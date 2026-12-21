// EB05-023 Osome, Character. What its printed text promises: when played, its
// player may trash 2 Events from hand to draw 3 cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const OSOME = 'EB05-023';
const SHUT_UP = 'EB01-009'; // Event
const CHAMBRES = 'EB01-020'; // Event
const CHAMPION_RIFLE = 'EB01-028'; // Event
const DOMA = 'EB01-005'; // Character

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

test('EB05-023 trashes 2 Events from hand to draw 3', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [OSOME, SHUT_UP, CHAMBRES, CHAMPION_RIFLE, DOMA], deck: 10, activeDon: 1 },
    {},
  );
  const inHand = (id: string) => engine.findCardInZone('south', 'hand', id);
  const shutUp = inHand(SHUT_UP);
  const chambres = inHand(CHAMBRES);
  const rifle = inHand(CHAMPION_RIFLE);
  const doma = inHand(DOMA);

  engine.play(OSOME, 'south');
  engine.acceptLeadingOptional('south');
  const choices = offered(engine, 'south');
  assert.deepEqual(new Set(choices), new Set([shutUp, chambres, rifle]), 'only Events can be trashed');
  assert.ok(!choices.includes(doma));
  pick(engine, 'south', [shutUp, chambres]);

  const trashIds = board(engine, 'south').trash.map((c) => c.instanceId);
  assert.deepEqual(new Set(trashIds), new Set([shutUp, chambres]));
  assert.equal(board(engine, 'south').hand.length, 5, '2 left in hand plus 3 drawn');
  assert.equal(engine.getState().players.south.deck.length, 7);
});

test('EB05-023 draws nothing with only 1 Event in hand', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [OSOME, SHUT_UP, DOMA], deck: 10, activeDon: 1 },
    {},
  );
  engine.play(OSOME, 'south');
  assert.equal(engine.hasPendingChoice('south'), false, 'nothing is offered');
  assert.equal(board(engine, 'south').hand.length, 2);
  assert.equal(engine.getState().players.south.deck.length, 10);
});

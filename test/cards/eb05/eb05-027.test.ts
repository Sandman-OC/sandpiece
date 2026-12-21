// EB05-027 Hibari, Character. What its printed text promises: when played, its
// player draws 3 and trashes 2 cards from hand, then may send one Character
// on either side whose cost is at most 2 to the bottom of its owner's deck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const HIBARI = 'EB05-027';
const DOMA = 'EB01-005'; // cost 1, no effect
const SAI = 'OP01-012'; // cost 2, no effect
const SHINOBU = 'OP01-043'; // cost 3, no effect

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

test('EB05-027 draws 3, trashes 2, then puts a Character of cost 2 or less at the bottom of its owner\'s deck', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [HIBARI], character: [DOMA], deck: 10, activeDon: 5 },
    { character: [SAI, SHINOBU], deck: 10 },
  );
  const doma = engine.findCardInZone('south', 'character', DOMA);
  const sai = engine.findCardInZone('north', 'character', SAI);
  const shinobu = engine.findCardInZone('north', 'character', SHINOBU);

  engine.play(HIBARI, 'south');
  assert.equal(engine.getState().players.south.deck.length, 7, '3 cards are drawn');
  const drawn = offered(engine, 'south');
  assert.equal(drawn.length, 3, 'the trash is picked from the 3 cards in hand');
  pick(engine, 'south', drawn.slice(0, 2));
  assert.equal(board(engine, 'south').hand.length, 1);
  assert.equal(board(engine, 'south').trash.length, 2);

  const choices = offered(engine, 'south');
  assert.deepEqual(new Set(choices), new Set([doma, sai]), 'either side, cost 2 or less');
  assert.ok(!choices.includes(shinobu), 'the cost 3 Shinobu is not offered');
  pick(engine, 'south', [sai]);
  assert.equal(engine.getState().players.north.deck.at(-1), sai, 'Sai is at the bottom of its owner\'s deck');
  assert.equal(engine.getState().players.north.deck.length, 11);
});

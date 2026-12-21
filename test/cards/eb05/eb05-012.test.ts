// EB05-012 Camie, Character. What its printed text promises: when played, it
// rests up to 1 of the opponent's Characters with a cost of 6 or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CAMIE = 'EB05-012';
const MOUNTAIN_GOD = 'EB01-018'; // cost 5, no effect
const CROCUS = 'EB01-041'; // cost 6, no effect
const JONATHAN = 'EB02-043'; // cost 7, no effect

type Seat = 'south' | 'north';
const board = (engine: OnePieceTestEngine, seat: Seat) => engine.getView(seat).players[seat];
const restedOf = (engine: OnePieceTestEngine, seat: Seat, id: string) =>
  board(engine, seat).characters.find((c) => c?.instanceId === id)?.rested;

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

test('EB05-012 rests up to 1 opponent Character with a cost of 6 or less when played', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CAMIE], deck: 10, activeDon: 3 },
    { character: [MOUNTAIN_GOD, CROCUS, JONATHAN], deck: 10 },
  );
  const mountainGod = engine.findCardInZone('north', 'character', MOUNTAIN_GOD);
  const crocus = engine.findCardInZone('north', 'character', CROCUS);
  const jonathan = engine.findCardInZone('north', 'character', JONATHAN);

  engine.play(CAMIE, 'south');
  assert.deepEqual(new Set(offered(engine, 'south')), new Set([mountainGod, crocus]), 'the cost 7 Jonathan is not offered');
  pick(engine, 'south', [crocus]);
  assert.equal(restedOf(engine, 'north', crocus), true);
  assert.equal(restedOf(engine, 'north', mountainGod), false, 'only one is rested');
  assert.equal(restedOf(engine, 'north', jonathan), false);
});

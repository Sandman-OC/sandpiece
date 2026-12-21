// EB05-005 Belo Betty, Character. What its printed text promises:
// - on play, up to 3 of its player's Characters that are Revolutionary Army
//   and have a [Trigger] gain +2000 power during this turn;
// - as an Activate: Main, its player may trash it to give up to 1 of the
//   opponent's Characters -2000 power during this turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const BELO_BETTY = 'EB05-005';
const LINDBERGH = 'OP09-114'; // Revolutionary Army with a [Trigger], 4000 power
const INAZUMA = 'OP10-100'; // Revolutionary Army with a [Trigger], 5000 power
const SABO = 'EB02-002'; // Revolutionary Army, no [Trigger], 5000 power
const CARROT = 'OP01-009'; // [Trigger] but Minks, 3000 power
const MORLEY = 'OP05-016'; // Revolutionary Army with a [Trigger]
const LINDBERGH_RED = 'OP05-017'; // Revolutionary Army with a [Trigger]
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power, no effect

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

test('EB05-005 gives up to 3 Revolutionary Army Characters with a [Trigger] +2000 this turn when played', () => {
  const engine = OnePieceTestEngine.create(
    { character: [LINDBERGH, INAZUMA, SABO, CARROT], hand: [BELO_BETTY], deck: 10, activeDon: 2 },
    {},
  );
  const [lindbergh, inazuma, sabo, carrot] = [LINDBERGH, INAZUMA, SABO, CARROT].map((id) =>
    engine.findCardInZone('south', 'character', id),
  ) as [string, string, string, string];

  engine.play(BELO_BETTY, 'south');
  assert.deepEqual(new Set(offered(engine, 'south')), new Set([lindbergh, inazuma]), 'Sabo has no [Trigger], Carrot is not Revolutionary Army');
  pick(engine, 'south', [lindbergh, inazuma]);

  assert.equal(powerOf(engine, 'south', lindbergh), 6000);
  assert.equal(powerOf(engine, 'south', inazuma), 7000);
  assert.equal(powerOf(engine, 'south', sabo), 5000);
  assert.equal(powerOf(engine, 'south', carrot), 3000);

  engine.endTurn('south');
  assert.equal(powerOf(engine, 'south', lindbergh), 4000, 'the boost ends with the turn');
});

test('EB05-005 boosts at most 3 Characters', () => {
  const engine = OnePieceTestEngine.create(
    { character: [LINDBERGH, INAZUMA, MORLEY, LINDBERGH_RED], hand: [BELO_BETTY], deck: 10, activeDon: 2 },
    {},
  );
  const four = [LINDBERGH, INAZUMA, MORLEY, LINDBERGH_RED].map((id) => engine.findCardInZone('south', 'character', id));
  const before = four.map((id) => powerOf(engine, 'south', id)!);
  engine.play(BELO_BETTY, 'south');
  assert.deepEqual(new Set(offered(engine, 'south')), new Set(four));
  const tooMany = engine.expectFailure({ type: 'resolvePrompt', seat: 'south', promptId: prompt(engine, 'south').id, selectedIds: four });
  assert.equal(tooMany.accepted, false, 'a fourth Character is refused');
  pick(engine, 'south', four.slice(0, 3));
  assert.deepEqual(
    four.map((id, i) => powerOf(engine, 'south', id)! - before[i]!),
    [2000, 2000, 2000, 0],
  );
});

test('EB05-005 may trash itself to give an opponent Character -2000 this turn', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: BELO_BETTY, playedOnTurn: 0 }, SABO], deck: 10 },
    { character: [MOUNTAIN_GOD], deck: 10 },
  );
  const mountainGod = engine.findCardInZone('north', 'character', MOUNTAIN_GOD);

  engine.activateMain(BELO_BETTY, 'south');
  engine.acceptLeadingOptional('south');
  assert.deepEqual(offered(engine, 'south'), [mountainGod], 'only opponent Characters, not its Leader or own Characters');
  pick(engine, 'south', [mountainGod]);

  assert.ok(board(engine, 'south').trash.some((c) => c.cardId === BELO_BETTY), 'Belo Betty is trashed');
  assert.equal(powerOf(engine, 'north', mountainGod), 5000);
  engine.endTurn('south');
  assert.equal(powerOf(engine, 'north', mountainGod), 7000, 'only during this turn');
});

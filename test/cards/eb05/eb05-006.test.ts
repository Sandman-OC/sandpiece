// EB05-006 Miss Buckingham Stussy, Character. What its printed text promises:
// once per turn, as an Activate: Main, its player may take the top card of
// their Life into hand to choose one: up to 1 Character gains +3000 power, or
// up to 1 Character gets -4000 power, either during this turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const STUSSY = 'EB05-006';
const SABO = 'EB02-002'; // 5000 power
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

function answer(engine: OnePieceTestEngine, seat: Seat, optionId: string) {
  engine.exec({ type: 'resolvePrompt', seat, promptId: prompt(engine, seat).id, optionId });
}

function setup() {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: STUSSY, playedOnTurn: 0 }, SABO], deck: 10 },
    { character: [MOUNTAIN_GOD], deck: 10 },
  );
  return {
    engine,
    sabo: engine.findCardInZone('south', 'character', SABO),
    stussy: engine.findCardInZone('south', 'character', STUSSY),
    mountainGod: engine.findCardInZone('north', 'character', MOUNTAIN_GOD),
  };
}

test('EB05-006 takes the top Life card to give a Character -4000 this turn, once per turn', () => {
  const { engine, sabo, stussy, mountainGod } = setup();
  const topLife = engine.getState().players.south.life[0];

  engine.activateMain(STUSSY, 'south');
  engine.acceptLeadingOptional('south');
  assert.equal(board(engine, 'south').lifeCount, 3, 'one Life card is taken');
  assert.ok(board(engine, 'south').hand.some((c) => c.instanceId === topLife), 'the top one goes to hand');

  answer(engine, 'south', '1');
  assert.deepEqual(new Set(offered(engine, 'south')), new Set([sabo, stussy, mountainGod]), 'any Character, either side');
  pick(engine, 'south', [mountainGod]);
  assert.equal(powerOf(engine, 'north', mountainGod), 3000);

  const again = engine.expectFailure({ type: 'activateEffect', seat: 'south', sourceInstanceId: stussy, trigger: 'activateMain' });
  assert.equal(again.accepted, false, 'a second activation in the same turn is refused');

  engine.endTurn('south');
  assert.equal(powerOf(engine, 'north', mountainGod), 7000, 'only during this turn');
});

test('EB05-006 can instead give one of its player\'s Characters +3000', () => {
  const { engine, sabo } = setup();
  engine.activateMain(STUSSY, 'south');
  engine.acceptLeadingOptional('south');
  answer(engine, 'south', '0');
  pick(engine, 'south', [sabo]);
  assert.equal(powerOf(engine, 'south', sabo), 8000);
});

test('EB05-006 cannot be activated with no Life cards', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: STUSSY, playedOnTurn: 0 }], life: 0, deck: 10 },
    { character: [MOUNTAIN_GOD] },
  );
  const refused = engine.expectFailure({
    type: 'activateEffect',
    seat: 'south',
    sourceInstanceId: engine.findCardInZone('south', 'character', STUSSY),
    trigger: 'activateMain',
  });
  assert.equal(refused.accepted, false, 'the Life cost cannot be paid');
});

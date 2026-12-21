// EB05-011 Otohime, Character. What its printed text promises: when played,
// if its player's Leader is Shirahoshi, they may turn the face-up top card of
// their Life face-down to rest up to 1 of the opponent's Characters with a
// cost of 5 or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const OTOHIME = 'EB05-011';
const SHIRAHOSHI_LEADER = 'OP11-022';
const OTHER_LEADER = 'OP13-001';
const HIGUMA = 'OP13-013';
const MOUNTAIN_GOD = 'EB01-018'; // cost 5, no effect
const CROCUS = 'EB01-041'; // cost 6, no effect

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

function setup(leaderCardId: string, topLifeFaceUp: boolean) {
  const engine = OnePieceTestEngine.create(
    {
      leaderCardId,
      hand: [OTOHIME],
      life: [{ cardId: HIGUMA, faceUp: topLifeFaceUp }, HIGUMA, HIGUMA, HIGUMA],
      deck: 10,
      activeDon: 1,
    },
    { character: [MOUNTAIN_GOD, CROCUS], deck: 10 },
  );
  const topLife = engine.getState().players.south.life[0]!;
  const faceUp = () => engine.getState().cards[topLife]!.faceUp;
  return {
    engine,
    faceUp,
    mountainGod: engine.findCardInZone('north', 'character', MOUNTAIN_GOD),
    crocus: engine.findCardInZone('north', 'character', CROCUS),
  };
}

test('EB05-011 turns the face-up top Life card face-down to rest an opponent Character of cost 5 or less', () => {
  const { engine, faceUp, mountainGod, crocus } = setup(SHIRAHOSHI_LEADER, true);
  engine.play(OTOHIME, 'south');
  engine.acceptLeadingOptional('south');
  assert.equal(faceUp(), false, 'the top Life card is now face-down');
  assert.deepEqual(offered(engine, 'south'), [mountainGod], 'the cost 6 Crocus is not offered');
  pick(engine, 'south', [mountainGod]);
  assert.equal(restedOf(engine, 'north', mountainGod), true);
  assert.equal(restedOf(engine, 'north', crocus), false);
});

test('EB05-011 does nothing under a Leader other than Shirahoshi', () => {
  const { engine, faceUp, mountainGod } = setup(OTHER_LEADER, true);
  engine.play(OTOHIME, 'south');
  assert.equal(engine.hasPendingChoice('south'), false, 'nothing is offered');
  assert.equal(faceUp(), true, 'the Life card stays face-up');
  assert.equal(restedOf(engine, 'north', mountainGod), false);
});

test('EB05-011 cannot pay its cost when the top Life card is already face-down', () => {
  const { engine, mountainGod } = setup(SHIRAHOSHI_LEADER, false);
  engine.play(OTOHIME, 'south');
  assert.equal(engine.hasPendingChoice('south'), false, 'nothing is offered');
  assert.equal(restedOf(engine, 'north', mountainGod), false);
});

// EB05-029 Kimono Sleeve Cage, Event. What its printed text promises:
// - [Main]: its player may trash 1 card from hand to negate up to 1 of the
//   opponent's Characters with a cost of 6 or less for the turn and return it
//   to its owner's hand (the engine runs the return only);
// - [Trigger]: its player draws 2 and trashes 1 card from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const KIMONO_CAGE = 'EB05-029';
const CROCUS = 'EB01-041'; // cost 6, no effect
const JONATHAN = 'EB02-043'; // cost 7, no effect
const DOMA = 'EB01-005';
const SAI = 'OP01-012';
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power, no effect
const FILLER = 'OP13-013';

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

test('EB05-029 trashes 1 card from hand to return an opponent Character of cost 6 or less to hand', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [KIMONO_CAGE, DOMA, SAI], deck: 10, activeDon: 5 },
    { character: [CROCUS, JONATHAN], deck: 10 },
  );
  const doma = engine.findCardInZone('south', 'hand', DOMA);
  const crocus = engine.findCardInZone('north', 'character', CROCUS);
  const jonathan = engine.findCardInZone('north', 'character', JONATHAN);

  engine.play(KIMONO_CAGE, 'south');
  engine.acceptLeadingOptional('south');
  pick(engine, 'south', [doma]);
  assert.ok(board(engine, 'south').trash.some((c) => c.instanceId === doma), 'Doma pays the cost');

  const choices = offered(engine, 'south');
  assert.deepEqual(choices, [crocus], 'the cost 7 Jonathan is not offered');
  assert.ok(!choices.includes(jonathan));
  pick(engine, 'south', [crocus]);
  assert.ok(engine.getState().players.north.hand.includes(crocus), 'Crocus is back in its owner\'s hand');
  assert.ok(board(engine, 'north').characters.some((c) => c?.instanceId === jonathan));
});

test('EB05-029 as a [Trigger] draws 2 and trashes 1', () => {
  const engine = OnePieceTestEngine.create(
    { life: [KIMONO_CAGE, FILLER, FILLER], deck: 10 },
    { character: [{ cardId: MOUNTAIN_GOD, playedOnTurn: 0 }], deck: 10 },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(MOUNTAIN_GOD, engine.leader('south'));
  engine.asSouth().activateLifeTrigger();
  assert.equal(engine.getState().players.south.deck.length, 8, '2 cards are drawn');
  const hand = offered(engine, 'south');
  assert.equal(hand.length, 2);
  pick(engine, 'south', [hand[0]!]);
  assert.equal(board(engine, 'south').hand.length, 1, 'one of them is trashed');
  assert.ok(board(engine, 'south').trash.some((c) => c.instanceId === hand[0]));
});

// EB05-016 Nico Robin, Character. What its printed text promises:
// - when played during its player's turn, they may play up to 1 Wisdom
//   Character card with a cost of 5 or less from hand;
// - as a [Trigger], it rests up to 1 of the opponent's Characters with a cost
//   of 6 or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const ROBIN = 'EB05-016';
const OTSURU = 'OP01-036'; // Wisdom, cost 1, no effect
const KOMEI = 'EB02-034'; // Wisdom, cost 4, no effect
const CROCUS = 'EB01-041'; // Wisdom, cost 6, no effect
const SHINOBU = 'OP01-043'; // Special, cost 3, no effect
const MOUNTAIN_GOD = 'EB01-018'; // cost 5, no effect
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

test('EB05-016 plays a Wisdom Character of cost 5 or less from hand when played', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [ROBIN, OTSURU, KOMEI, CROCUS, SHINOBU], deck: 10, activeDon: 6 },
    {},
  );
  const inHand = (id: string) => engine.findCardInZone('south', 'hand', id);
  const otsuru = inHand(OTSURU);
  const komei = inHand(KOMEI);
  const crocus = inHand(CROCUS);
  const shinobu = inHand(SHINOBU);

  engine.play(ROBIN, 'south');
  const choices = offered(engine, 'south');
  assert.deepEqual(new Set(choices), new Set([otsuru, komei]), 'only Wisdom Characters of cost 5 or less');
  assert.ok(!choices.includes(crocus) && !choices.includes(shinobu));
  pick(engine, 'south', [komei]);
  assert.ok(board(engine, 'south').characters.some((c) => c?.instanceId === komei), 'Komei is on the field');
  assert.equal(board(engine, 'south').activeDon, 0, 'only Robin\'s own cost was paid');
});

test('EB05-016 as a [Trigger] rests an opponent Character with a cost of 6 or less', () => {
  const engine = OnePieceTestEngine.create(
    { life: [ROBIN, SHINOBU, SHINOBU], deck: 10 },
    { character: [{ cardId: MOUNTAIN_GOD, playedOnTurn: 0 }, CROCUS, JONATHAN], deck: 10 },
    { activeSeat: 'north' },
  );
  const crocus = engine.findCardInZone('north', 'character', CROCUS);
  const jonathan = engine.findCardInZone('north', 'character', JONATHAN);

  engine.asNorth().attack(MOUNTAIN_GOD, engine.leader('south'));
  engine.asSouth().activateLifeTrigger();
  const choices = offered(engine, 'south');
  assert.ok(choices.includes(crocus), 'the cost 6 Crocus is offered');
  assert.ok(!choices.includes(jonathan), 'the cost 7 Jonathan is not');
  pick(engine, 'south', [crocus]);
  assert.equal(restedOf(engine, 'north', crocus), true);
  assert.equal(restedOf(engine, 'north', jonathan), false);
});

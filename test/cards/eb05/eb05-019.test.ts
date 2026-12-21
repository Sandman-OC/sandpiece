// EB05-019, Land of Wano Event. What its printed text promises:
// - [Counter]: its player may rest 1 of their cards to give up to 1 of their
//   Land of Wano Leader or Characters +4000 power during this battle;
// - [Trigger]: if the opponent has 3 or fewer Life cards, its player may play
//   up to 1 Land of Wano Character card with 6000 power or less from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const OPEN_THE_COUNTRY = 'EB05-019';
const SHINOBU = 'OP01-043'; // Land of Wano, 5000 power, no effect
const OTSURU = 'OP01-036'; // Land of Wano, 3000 power, no effect
const MOUNTAIN_GOD = 'EB01-018'; // Land of Wano, 7000 power, no effect
const KOMEI = 'EB02-034'; // Navy, 6000 power, no effect
const SABO = 'EB02-002'; // Dressrosa, 5000 power

type Seat = 'south' | 'north';
const board = (engine: OnePieceTestEngine, seat: Seat) => engine.getView(seat).players[seat];
const onField = (engine: OnePieceTestEngine, seat: Seat, id: string) =>
  board(engine, seat).characters.find((c) => c?.instanceId === id);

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

test('EB05-019 as a Counter rests 1 card to give a Land of Wano Character +4000 this battle', () => {
  const engine = OnePieceTestEngine.create(
    {
      hand: [OPEN_THE_COUNTRY],
      character: [{ cardId: SHINOBU, rested: true }, OTSURU, SABO],
      deck: 10,
      activeDon: 2,
    },
    { character: [{ cardId: MOUNTAIN_GOD, playedOnTurn: 0 }], deck: 10 },
    { activeSeat: 'north' },
  );
  const shinobu = engine.findCardInZone('south', 'character', SHINOBU);
  const otsuru = engine.findCardInZone('south', 'character', OTSURU);
  const sabo = engine.findCardInZone('south', 'character', SABO);
  const leader = engine.leader('south');

  engine.asNorth().attack(MOUNTAIN_GOD, shinobu);
  engine.asSouth().chooseCounter(OPEN_THE_COUNTRY);
  engine.acceptLeadingOptional('south');
  pick(engine, 'south', [leader]);
  assert.equal(board(engine, 'south').leader.rested, true, 'the Leader is rested to pay');

  const choices = offered(engine, 'south');
  assert.ok(choices.includes(shinobu) && choices.includes(otsuru), 'Land of Wano Characters are offered');
  assert.ok(!choices.includes(sabo), 'the Dressrosa Sabo is not');
  assert.ok(!choices.includes(leader), 'nor the Supernovas Leader');
  pick(engine, 'south', [shinobu]);
  assert.ok(onField(engine, 'south', shinobu), 'the 9000 power Shinobu survives the 7000 power attack');
  assert.equal(onField(engine, 'south', shinobu)?.power, 5000, 'the boost ends with the battle');
});

function triggerSetup(opponentLife: number) {
  const engine = OnePieceTestEngine.create(
    { hand: [SHINOBU, OTSURU, MOUNTAIN_GOD, KOMEI], life: [OPEN_THE_COUNTRY, OTSURU, OTSURU], deck: 10 },
    { character: [{ cardId: MOUNTAIN_GOD, playedOnTurn: 0 }], life: opponentLife, deck: 10 },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(MOUNTAIN_GOD, engine.leader('south'));
  engine.asSouth().chooseCounter();
  return engine;
}

test('EB05-019 as a [Trigger] plays a Land of Wano Character of 6000 power or less when the opponent has 3 Life', () => {
  const engine = triggerSetup(3);
  const inHand = (id: string) => engine.findCardInZone('south', 'hand', id);
  const shinobu = inHand(SHINOBU);
  const otsuru = inHand(OTSURU);
  const mountainGod = inHand(MOUNTAIN_GOD);
  const komei = inHand(KOMEI);
  engine.asSouth().activateLifeTrigger();
  const choices = offered(engine, 'south');
  assert.deepEqual(new Set(choices), new Set([shinobu, otsuru]), 'not the 7000 power Mountain God nor the Navy Komei');
  assert.ok(!choices.includes(mountainGod) && !choices.includes(komei));
  pick(engine, 'south', [shinobu]);
  assert.ok(onField(engine, 'south', shinobu), 'Shinobu is played');
});

test('EB05-019 as a [Trigger] plays nothing while the opponent has 4 Life', () => {
  const engine = triggerSetup(4);
  engine.asSouth().activateLifeTrigger();
  assert.equal(engine.hasPendingChoice('south'), false, 'no card is offered');
  assert.equal(board(engine, 'south').characters.filter(Boolean).length, 0, 'no Character is played');
  assert.equal(board(engine, 'south').hand.length, 4, 'the hand is unchanged');
});

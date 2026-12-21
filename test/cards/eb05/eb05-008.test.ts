// EB05-008 Luffy, Now's Your Chance, Event. What its printed text promises:
// - [Main]: its player may give 1 active DON!! to their Leader and reveal 2
//   red Events from hand to give up to 1 of the opponent's rested Characters
//   -7000 power during this turn;
// - [Counter]: if its player has no Character with a cost of 5 or more, up to
//   1 of their Leader or Characters gains +4000 power during this battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CHANCE = 'EB05-008';
const RADICAL_BEAM = 'OP01-029'; // red Event
const RAFFLESIA = 'OP01-028'; // red Event
const SHUT_UP = 'EB01-009'; // red Event
const ICE_AGE = 'OP02-117'; // black Event
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power, cost 5, no effect
const DON_ACCINO = 'EB02-004'; // 10000 power, no effect
const SABO = 'EB02-002'; // cost 4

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

test('EB05-008 gives 1 DON!! to the Leader and reveals 2 red Events to give a rested opponent Character -7000', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CHANCE, RADICAL_BEAM, RAFFLESIA, SHUT_UP, ICE_AGE], deck: 10, activeDon: 2 },
    { character: [{ cardId: MOUNTAIN_GOD, rested: true }, DON_ACCINO], deck: 10 },
  );
  const reds = [RADICAL_BEAM, RAFFLESIA, SHUT_UP].map((id) => engine.findCardInZone('south', 'hand', id));
  const iceAge = engine.findCardInZone('south', 'hand', ICE_AGE);
  const mountainGod = engine.findCardInZone('north', 'character', MOUNTAIN_GOD);
  const donAccino = engine.findCardInZone('north', 'character', DON_ACCINO);

  engine.play(CHANCE, 'south');
  engine.acceptLeadingOptional('south');
  const revealable = offered(engine, 'south');
  assert.deepEqual(new Set(revealable), new Set(reds), 'only red Events can be revealed');
  assert.ok(!revealable.includes(iceAge), 'the black Ice Age cannot');
  pick(engine, 'south', reds.slice(0, 2));

  assert.equal(board(engine, 'south').leader.attachedDon, 1, 'the Leader got 1 DON!!');
  assert.equal(board(engine, 'south').activeDon, 0, '1 DON!! paid the cost, 1 went to the Leader');
  assert.deepEqual(offered(engine, 'south'), [mountainGod], 'the active Don Accino is not offered');
  assert.ok(!offered(engine, 'south').includes(donAccino));
  pick(engine, 'south', [mountainGod]);
  assert.equal(powerOf(engine, 'north', mountainGod), 0);
});

// The opponent attacks the Leader with a 7000 power Character: the Leader at
// 5000 is hit unless the Counter adds its +4000 for this battle.
function counterSetup(southCharacters: string[]) {
  const engine = OnePieceTestEngine.create(
    { hand: [CHANCE], character: southCharacters, deck: 10, activeDon: 1 },
    { character: [{ cardId: MOUNTAIN_GOD, playedOnTurn: 0 }], deck: 10 },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(MOUNTAIN_GOD, engine.leader('south'));
  engine.asSouth().chooseCounter(CHANCE);
  return engine;
}

test('EB05-008 as a Counter gives the Leader +4000 this battle with no Character of cost 5 or more', () => {
  const engine = counterSetup([SABO]);
  const leader = engine.leader('south');
  assert.ok(offered(engine, 'south').includes(leader));
  pick(engine, 'south', [leader]);
  assert.equal(board(engine, 'south').lifeCount, 4, 'the 9000 power Leader is not hit');
  assert.equal(board(engine, 'south').leader.power, 5000, 'the boost ends with the battle');
});

test('EB05-008 as a Counter does nothing while its player has a Character of cost 5 or more', () => {
  const engine = counterSetup([MOUNTAIN_GOD]);
  assert.equal(engine.hasPendingChoice('south'), false, 'no target is asked for');
  assert.equal(board(engine, 'south').lifeCount, 3, 'the Leader is hit');
});

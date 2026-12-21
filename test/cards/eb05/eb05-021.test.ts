// EB05-021 Alvida, Character. What its printed text promises:
// - when played, its player draws 2 and may play up to 1 Cross Guild
//   Character card with a cost of 8 or less from hand; after that they cannot
//   play Character cards for the rest of the turn;
// - when it attacks, up to 1 of the opponent's Characters has its effects
//   negated during this turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const ALVIDA = 'EB05-021';
const MR_1 = 'OP09-055'; // Cross Guild, cost 5, no effect
const BUGGY = 'OP09-051'; // Cross Guild, cost 10
const MOUNTAIN_GOD = 'EB01-018'; // Land of Wano, cost 5, no effect
const DOMA = 'EB01-005'; // cost 1, no effect
const WANDA = 'EB03-019'; // [Blocker] and nothing else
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

test('EB05-021 draws 2, plays a Cross Guild Character of cost 8 or less, then blocks Character plays this turn', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [ALVIDA, MR_1, BUGGY, MOUNTAIN_GOD, DOMA], deck: [FILLER, FILLER, FILLER, FILLER], activeDon: 10 },
    {},
  );
  const inHand = (id: string) => engine.findCardInZone('south', 'hand', id);
  const mr1 = inHand(MR_1);
  const buggy = inHand(BUGGY);
  const mountainGod = inHand(MOUNTAIN_GOD);
  const doma = inHand(DOMA);

  engine.play(ALVIDA, 'south');
  assert.equal(engine.getState().players.south.deck.length, 2, '2 cards are drawn');
  const choices = offered(engine, 'south');
  assert.deepEqual(choices, [mr1], 'not the cost 10 Buggy nor the Land of Wano Mountain God');
  assert.ok(!choices.includes(buggy) && !choices.includes(mountainGod));
  pick(engine, 'south', [mr1]);
  assert.ok(board(engine, 'south').characters.some((c) => c?.instanceId === mr1), 'Mr.1 is played');

  assert.equal(board(engine, 'south').activeDon, 1, 'one DON!! is left for the cost 1 Doma');
  const refused = engine.expectFailure({ type: 'playCard', seat: 'south', instanceId: doma });
  assert.equal(refused.accepted, false, 'no other Character can be played this turn');
});

test('EB05-021 negates an opponent Character\'s effects for the turn when it attacks', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: ALVIDA, playedOnTurn: 0 }], deck: 10 },
    { character: [WANDA, MOUNTAIN_GOD], deck: 10 },
  );
  const wanda = engine.findCardInZone('north', 'character', WANDA);
  const northLeader = engine.leader('north');

  engine.asSouth().attack(ALVIDA, northLeader);
  assert.equal(offered(engine, 'south').length, 2, 'any opponent Character can be chosen');
  pick(engine, 'south', [wanda]);
  assert.equal(engine.hasPendingChoice('north'), false, 'the negated Wanda cannot block');
  assert.equal(board(engine, 'north').lifeCount, 3, 'the attack hits');

  engine.endTurn('south');
  engine.endTurn('north');
  engine.asSouth().attack(ALVIDA, northLeader);
  pick(engine, 'south', []);
  assert.ok(offered(engine, 'north').includes(wanda), 'on a later turn Wanda can block again');
});

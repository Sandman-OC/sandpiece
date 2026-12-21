// OP18-076 Shark Submerge 3, Stage. What its printed text promises:
// - when played, its player draws one card and then adds up to one rested DON!!
//   from their DON!! deck;
// - when the opponent attacks, its player may rest it so that their Leader, if it
//   has 5000 power or less, and up to two of their Characters gain 1000 power for
//   the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-076'; // cost 5
const NEWGATE = 'OP02-001'; // Leader with 6000 power
const KRIEG = 'OP01-066'; // 6000 power, no effect
const BELLAMY = 'OP01-076'; // 4000 power, no effect
const MARCO = 'OP01-023';
const URASHIMA = 'OP01-092'; // 9000 power, no effect

test('OP18-076 draws 1 and adds 1 rested DON!! when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD], activeDon: 5, deck: 3, donDeckCount: 5 }, {});
  const south = engine.asSouth();

  south.play(CARD);
  south.chooseAddDon(1);

  const view = south.view().players.south;
  assert.equal(view.hand.length, 1, 'drew 1');
  assert.equal(view.restedDon, 6, '5 rested to play it and 1 added rested');
});

function attackedWithStage(leaderCardId?: string) {
  const engine = OnePieceTestEngine.create(
    {
      ...(leaderCardId ? { leaderCardId } : {}),
      stage: CARD,
      character: [
        { cardId: KRIEG, playedOnTurn: 0 },
        { cardId: BELLAMY, playedOnTurn: 0 },
        { cardId: MARCO, playedOnTurn: 0 },
      ],
    },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  const south = engine.asSouth();
  const before = south.view().players.south;
  const power = {
    leader: before.leader.power,
    marco: before.characters.find((c) => c?.cardId === MARCO)!.power,
  };
  engine.asNorth().attack(URASHIMA, engine.leader('south'));
  south.acceptOptional();
  south.chooseTargets(KRIEG, BELLAMY);
  return { engine, south, power };
}

test('OP18-076 rests on an opposing attack to give a 5000 power Leader and 2 Characters +1000', () => {
  const { engine, south, power } = attackedWithStage();
  const view = south.view().players.south;
  assert.equal(view.stage?.rested, true, 'the Stage was rested');
  assert.equal(view.leader.power, 6000, 'the 5000 power Leader gained 1000');
  assert.equal(view.characters.find((c) => c?.cardId === KRIEG)!.power, 7000);
  assert.equal(view.characters.find((c) => c?.cardId === BELLAMY)!.power, 5000);
  assert.equal(view.characters.find((c) => c?.cardId === MARCO)!.power, power.marco, 'the third Character did not');
  assert.equal(engine.hasPendingChoice('south'), false);
});

test('OP18-076 does not boost a Leader with more than 5000 power', () => {
  const { south, power } = attackedWithStage(NEWGATE);
  const view = south.view().players.south;
  assert.equal(power.leader, 6000);
  assert.equal(view.leader.power, 6000, 'the 6000 power Leader gained nothing');
  assert.equal(view.characters.find((c) => c?.cardId === KRIEG)!.power, 7000, 'the Characters still did');
});

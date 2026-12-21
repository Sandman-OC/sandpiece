// OP18-072 The Franky Family, Character. What its printed text promises:
// - it has Blocker;
// - once per turn, as an Activate: Main, its player may K.O. one of their own Stages
//   of cost 5 or less; then, if it was played this turn, up to one opposing
//   Character gets 3000 less power for the turn.
// The engine has no K.O.-a-Stage cost, so the definition runs the K.O. as the first
// step and applies the rest only once the Stage was K.O.'d.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-072'; // cost 5
const BIRDCAGE = 'OP05-040'; // Stage, cost 5, inactive without a Doflamingo Leader
const DRUM_KINGDOM = 'OP08-020'; // Stage, cost 1, only works on the opponent's turn
const KRIEG = 'OP01-066'; // 6000 power, no effect
const URASHIMA = 'OP01-092'; // 9000 power, no effect

function kriegPower(engine: OnePieceTestEngine) {
  return engine.getView('south').players.north.characters.find((c) => c?.cardId === KRIEG)!.power;
}

test('OP18-072 K.O.s a Stage to give an opposing Character -3000 on the turn it is played, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD, DRUM_KINGDOM], activeDon: 6, stage: BIRDCAGE },
    { character: [{ cardId: KRIEG, playedOnTurn: 0 }] },
  );
  const south = engine.asSouth();

  south.play(CARD);
  south.activateMain(CARD);
  south.acceptOptional();
  assert.ok(south.view().players.south.trash.some((c) => c.cardId === BIRDCAGE), 'the Stage was K.O.d');
  south.chooseTargets(KRIEG);
  assert.equal(kriegPower(engine), 3000, '6000 - 3000');

  south.play(DRUM_KINGDOM);
  const again = south.expectFailure({ type: 'activateEffect', sourceInstanceId: south.findOnField(CARD), trigger: 'activateMain' });
  assert.equal(again.accepted, false, 'a second activation in the same turn is refused');
});

test('OP18-072 only K.O.s the Stage when it was not played this turn', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: CARD, playedOnTurn: 0 }], stage: BIRDCAGE },
    { character: [{ cardId: KRIEG, playedOnTurn: 0 }] },
  );
  const south = engine.asSouth();

  south.activateMain(CARD);
  south.acceptOptional();

  assert.ok(south.view().players.south.trash.some((c) => c.cardId === BIRDCAGE), 'the Stage was K.O.d');
  assert.equal(engine.hasPendingChoice('south'), false, 'no Character is chosen');
  assert.equal(kriegPower(engine), 6000);
});

test('OP18-072 can block', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: CARD, playedOnTurn: 0 }] },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(URASHIMA, engine.leader('south'));
  engine.asSouth().chooseBlocker(CARD);
  assert.equal(engine.getView('south').players.south.lifeCount, 4, 'the Leader kept its Life');
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === CARD), 'it took the attack');
});

// OP18-066 Zambai, Character. What its printed text promises:
// - as an Activate: Main, its player may K.O. one of their own Stages of cost 5 or
//   less to give it Rush for the turn.
// The engine has no K.O.-a-Stage cost, so the definition runs the K.O. as the first
// step and grants Rush only once the Stage was K.O.'d.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-066'; // cost 5
const BIRDCAGE = 'OP05-040'; // Stage, cost 5, inactive without a Doflamingo Leader
const ARK_NOAH = 'OP06-041'; // Stage, cost 6, only an On Play

test('OP18-066 K.O.s a cost 5 Stage to attack on the turn it is played', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD], activeDon: 5, stage: BIRDCAGE }, {});
  const south = engine.asSouth();

  south.play(CARD);
  const zambai = south.findOnField(CARD);
  const early = south.expectFailure({ type: 'declareAttack', attackerId: zambai, targetId: engine.leader('north') });
  assert.equal(early.accepted, false, 'it cannot attack yet');

  south.activateMain(CARD);
  south.acceptOptional();
  if (south.hasPendingChoice()) south.chooseTargets(BIRDCAGE);
  assert.ok(south.view().players.south.trash.some((c) => c.cardId === BIRDCAGE), 'the Stage was K.O.d');

  south.attack(CARD, engine.leader('north'));
  assert.equal(engine.getView('north').players.north.lifeCount, 3, 'the attack hit');
});

test('OP18-066 cannot use a cost 6 Stage', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD], activeDon: 5, stage: ARK_NOAH }, {});
  const south = engine.asSouth();

  south.play(CARD);
  const refused = south.expectFailure({ type: 'activateEffect', sourceInstanceId: south.findOnField(CARD), trigger: 'activateMain' });
  assert.equal(refused.accepted, false, 'the activation is refused');
  assert.ok(!south.view().players.south.trash.some((c) => c.cardId === ARK_NOAH), 'the Stage stays');
});

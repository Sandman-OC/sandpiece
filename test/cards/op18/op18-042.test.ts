// OP18-042 Hack, Character. What its printed text promises:
// - when it is K.O.'d, its player draws one card;
// - once per turn, as an Activate: Main, its player may give one rested DON!!
//   to their Leader or a Character with the Dressrosa type.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const HACK = 'OP18-042'; // itself Dressrosa
const BELLAMY = 'OP01-076'; // Dressrosa, no effect
const KRIEG = 'OP01-066'; // Krieg Pirates, no effect
const URASHIMA = 'OP01-092'; // 9000 power, no effect

test('OP18-042 gives 1 rested DON!! to a Dressrosa card only, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    {
      character: [
        { cardId: HACK, playedOnTurn: 0 },
        { cardId: BELLAMY, playedOnTurn: 0 },
        { cardId: KRIEG, playedOnTurn: 0 },
      ],
      restedDon: 2,
    },
    {},
  );
  const south = engine.asSouth();
  const bellamy = south.findOnField(BELLAMY);

  south.activateMain(HACK);
  south.chooseAmount(1);
  const offered = south.pendingDecision('effectTargetSelection').steps[0];
  assert.equal(offered?.kind, 'selectEntity');
  if (offered?.kind !== 'selectEntity') return;
  const ids = offered.candidates.map((c) => c.ref.id);
  assert.ok(ids.includes(bellamy), 'Bellamy is offered');
  assert.ok(!ids.includes(south.findOnField(KRIEG)), 'the Krieg Pirates Character is not');
  assert.ok(!ids.includes(south.leader()), 'the default Leader has no Dressrosa type');
  south.chooseTargets(bellamy);

  assert.equal(engine.getState().cards[bellamy]!.attachedDon, 1, 'Bellamy has 1 DON!!');
  assert.equal(south.view().players.south.restedDon, 1, 'from the rested DON!!');

  const again = south.expectFailure({ type: 'activateEffect', sourceInstanceId: south.findOnField(HACK), trigger: 'activateMain' });
  assert.equal(again.accepted, false, 'a second activation in the same turn is refused');
});

test('OP18-042 draws 1 when it is K.O.d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: HACK, playedOnTurn: 0, rested: true }], deck: 5 },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  const handBefore = engine.getView('south').players.south.hand.length;

  engine.asNorth().attack(URASHIMA, HACK);

  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === HACK), 'Hack was K.O.d');
  assert.equal(engine.getView('south').players.south.hand.length, handBefore + 1, 'draws 1');
});

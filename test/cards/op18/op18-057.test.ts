// OP18-057 Atomic Dicer, Event. What its printed text promises:
// - as a Main, its player may rest 3 DON!! to return up to one Character of
//   cost 5 or less, from either side, to its owner's hand;
// - as a Counter, its player's Leader gains 3000 power for the battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-057'; // cost 1
const KINGDEW = 'OP02-006'; // cost 5, no effect
const THATCH = 'OP02-007'; // cost 6
const CROCODILE = 'OP02-053'; // 7000 power, no effect

test('OP18-057 rests 3 DON!! to return a Character of cost 5 or less to its owner\'s hand', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD], activeDon: 4 },
    {
      character: [
        { cardId: KINGDEW, playedOnTurn: 0 },
        { cardId: THATCH, playedOnTurn: 0 },
      ],
    },
  );
  const south = engine.asSouth();

  south.play(CARD);
  south.acceptOptional();
  assert.equal(south.view().players.south.activeDon, 0, '1 DON!! paid to play it and 3 rested');
  const step = south.pendingDecision('effectTargetSelection').steps[0];
  const offered = step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
  assert.deepEqual(offered, [KINGDEW], 'the cost 6 Character is not offered');
  south.chooseTargets(KINGDEW);

  const north = engine.getView('north').players.north;
  assert.deepEqual(north.characters.filter((c) => c).map((c) => c!.cardId), [THATCH]);
  assert.ok(north.hand.some((c) => c.cardId === KINGDEW), 'Kingdew went back to its owner\'s hand');
});

test('OP18-057 gives the Leader 3000 power in a battle as a Counter', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD], activeDon: 1 },
    { character: [{ cardId: CROCODILE, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  const lifeBefore = engine.getView('south').players.south.lifeCount;

  engine.asNorth().attack(CROCODILE, engine.leader('south'));
  engine.asSouth().chooseCounter(CARD);

  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore, 'the 5000 power Leader at 8000 held off the 7000 attack');
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === CARD));
});

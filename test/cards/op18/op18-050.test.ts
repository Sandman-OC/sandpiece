// OP18-050 Mr.3 & Miss.Goldenweek, Character. What its printed text promises:
// - it has Blocker;
// - when played, if its player's Leader has a type including Baroque Works, up to one
//   opposing Character of cost 7 or less cannot attack until the end of the
//   opponent's next End Phase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-050'; // cost 5
const BW_LEADER = 'OP18-041';
const OTHER_LEADER = 'OP13-001';
const KRIEG = 'OP01-066'; // cost 4, no effect
const HAJRUDIN = 'OP10-050'; // cost 7, no effect
const DON_ACCINO = 'EB02-004'; // cost 8, no effect

test('OP18-050 stops an opposing Character of cost 7 or less from attacking through the opponent\'s next turn', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: BW_LEADER, hand: [CARD], activeDon: 5 },
    {
      character: [
        { cardId: HAJRUDIN, playedOnTurn: 0 },
        { cardId: DON_ACCINO, playedOnTurn: 0 },
      ],
    },
  );
  const south = engine.asSouth();
  south.play(CARD);
  const step = south.pendingDecision('effectTargetSelection').steps[0];
  const offered = step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
  assert.deepEqual(offered, [HAJRUDIN], 'the cost 8 Character is not offered');
  south.chooseTargets(HAJRUDIN);

  south.endTurn();
  const north = engine.asNorth();
  const hajrudin = north.findOnField(HAJRUDIN);
  const refused = north.expectFailure({ type: 'declareAttack', attackerId: hajrudin, targetId: engine.leader('south') });
  assert.equal(refused.accepted, false, 'the chosen Character cannot attack on the opponent\'s turn');
  north.attack(DON_ACCINO, engine.leader('south'));
});

test('OP18-050 does nothing when the Leader has no Baroque Works type', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: OTHER_LEADER, hand: [CARD], activeDon: 5 },
    { character: [{ cardId: KRIEG, playedOnTurn: 0 }] },
  );
  engine.asSouth().play(CARD);
  assert.equal(engine.hasPendingChoice('south'), false, 'no target is asked for');
});

test('OP18-050 can block', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: CARD, playedOnTurn: 0 }] },
    { character: [{ cardId: DON_ACCINO, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(DON_ACCINO, engine.leader('south'));
  engine.asSouth().chooseBlocker(CARD);
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === CARD), 'it took the 10000 power attack in the Leader\'s place');
  assert.equal(engine.getView('south').players.south.lifeCount, 4, 'the Leader kept its Life');
});

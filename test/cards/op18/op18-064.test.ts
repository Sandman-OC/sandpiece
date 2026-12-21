// OP18-064 Saint Killingham, Character. What its printed text promises:
// - when played on its player's own turn, they may return 1 DON!! to the DON!! deck
//   so that up to one opposing Character with 7000 base power or less and up to one
//   with 5000 base power or less cannot attack until the end of the opponent's next
//   End Phase;
// - when it is K.O.'d, its player may return 1 DON!! to play it again from the trash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-064'; // cost 5, 6000 base power
const CROCODILE = 'OP02-053'; // 7000 base power, no effect
const BELLAMY = 'OP01-076'; // 4000 base power, no effect
const URASHIMA = 'OP01-092'; // 9000 base power, no effect

function legalCards(engine: OnePieceTestEngine) {
  const step = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  return step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
}

test('OP18-064 returns 1 DON!! to stop a 7000 and a 5000 base power Character from attacking', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD], activeDon: 6, donDeckCount: 4 },
    {
      character: [
        { cardId: CROCODILE, playedOnTurn: 0 },
        { cardId: BELLAMY, playedOnTurn: 0 },
        { cardId: URASHIMA, playedOnTurn: 0 },
      ],
    },
  );
  const south = engine.asSouth();

  south.play(CARD);
  south.acceptOptional();
  south.choose('effectCostReturnDon', ['active-don:0']);
  assert.equal(engine.getState().players.south.donDeckCount, 5, '1 DON!! went back to the DON!! deck');
  assert.deepEqual(new Set(legalCards(engine)), new Set([CROCODILE, BELLAMY]), 'the 9000 base power Character is not offered');
  south.chooseTargets(CROCODILE);
  assert.deepEqual(legalCards(engine), [BELLAMY], 'the second pick is 5000 base power or less');
  south.chooseTargets(BELLAMY);

  south.endTurn();
  const north = engine.asNorth();
  for (const blocked of [CROCODILE, BELLAMY]) {
    const refused = north.expectFailure({ type: 'declareAttack', attackerId: north.findOnField(blocked), targetId: engine.leader('south') });
    assert.equal(refused.accepted, false, `${blocked} cannot attack on the opponent's turn`);
  }
  north.attack(URASHIMA, engine.leader('south'));
});

test('OP18-064 returns 1 DON!! to come back from the trash when K.O.d, without its On Play on the opponent\'s turn', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: CARD, playedOnTurn: 0, rested: true }], activeDon: 1, donDeckCount: 4 },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }, { cardId: BELLAMY, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  const south = engine.asSouth();

  engine.asNorth().attack(URASHIMA, CARD);
  south.acceptOptional();

  const view = south.view().players.south;
  assert.deepEqual(view.characters.filter((c) => c).map((c) => c!.cardId), [CARD], 'it is back on the field');
  assert.ok(!view.trash.some((c) => c.cardId === CARD));
  assert.equal(engine.getState().players.south.donDeckCount, 5, '1 DON!! went back to the DON!! deck');
  assert.equal(engine.hasPendingChoice('south'), false, 'its On Play does not run on the opponent\'s turn');
});

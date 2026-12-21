// OP18-068 Senor Pink, Character. What its printed text promises:
// - once per turn, when it would be K.O.'d, its player may return 1 DON!! to the
//   DON!! deck instead;
// - when played, its player may return 1 DON!! to the DON!! deck so that up to one
//   opposing Character of cost 7 or less cannot be rested until the end of the
//   opponent's next End Phase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-068'; // cost 8, 9000 base power
const TOTSUKA = 'OP02-047'; // Event, cost 1, rests an opposing Character of cost 4 or less
const KRIEG = 'OP01-066'; // cost 4, no effect
const DON_ACCINO = 'EB02-004'; // cost 8, 10000 power, no effect

test('OP18-068 returns 1 DON!! so a cost 7 or less opposing Character cannot be rested', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD, TOTSUKA], activeDon: 10, donDeckCount: 0 },
    {
      character: [
        { cardId: KRIEG, playedOnTurn: 0 },
        { cardId: DON_ACCINO, playedOnTurn: 0 },
      ],
    },
  );
  const south = engine.asSouth();

  south.play(CARD);
  south.acceptOptional();
  south.choose('effectCostReturnDon', ['active-don:0']);
  assert.equal(engine.getState().players.south.donDeckCount, 1, '1 DON!! went back to the DON!! deck');
  const step = south.pendingDecision('effectTargetSelection').steps[0];
  const offered = step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
  assert.deepEqual(offered, [KRIEG], 'the cost 8 Character is not offered');
  south.chooseTargets(KRIEG);

  south.play(TOTSUKA);
  south.chooseTargets(KRIEG);

  const krieg = engine.getView('north').players.north.characters.find((c) => c?.cardId === KRIEG);
  assert.equal(krieg?.rested, false, 'Krieg could not be rested');
});

test('OP18-068 returns 1 DON!! instead of being K.O.d, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: CARD, playedOnTurn: 0, rested: true }], activeDon: 2, donDeckCount: 0 },
    {
      character: [
        { cardId: DON_ACCINO, playedOnTurn: 0 },
        { cardId: DON_ACCINO, playedOnTurn: 0 },
      ],
    },
    { activeSeat: 'north' },
  );
  const south = engine.asSouth();
  const [first, second] = engine.getState().players.north.characterArea;
  const pink = south.findOnField(CARD);

  engine.declareAttack(first!, pink, 'north');
  south.chooseOption('battleKoReplacement', 'yes');
  if (south.hasPendingChoice()) south.choose('effectReturnDon', ['active-don:0']);
  assert.ok(south.view().players.south.characters.some((c) => c?.cardId === CARD), 'it stayed on the field');
  assert.equal(engine.getState().players.south.donDeckCount, 1, '1 DON!! went back instead');

  engine.declareAttack(second!, pink, 'north');
  assert.equal(engine.hasPendingChoice('south'), false, 'no second replacement this turn');
  assert.ok(south.view().players.south.trash.some((c) => c.cardId === CARD), 'the second K.O. went through');
});

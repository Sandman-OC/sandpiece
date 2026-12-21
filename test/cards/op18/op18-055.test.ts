// OP18-055 Mr.9 & Ms. Wednesday, Character. What its printed text promises:
// - with at least one DON!! given to it, it has 1000 more power;
// - when played, up to one opposing Character of cost 2 or less goes back to its
//   owner's hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-055'; // cost 3, 4000 base power
const BELLAMY = 'OP01-076'; // cost 2, no effect
const MARCO = 'OP01-023'; // cost 3, no effect
const SAI = 'OP01-012'; // cost 2, no effect

test('OP18-055 has 1000 more power with a DON!! given', () => {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: CARD, playedOnTurn: 0 }], activeDon: 1 }, {});
  engine.asSouth().attachDon(CARD, 1);
  assert.equal(engine.getView('south').players.south.characters[0]!.power, 6000, '4000 + 1000 for the DON!! + 1000');
});

test('OP18-055 returns an opposing Character of cost 2 or less to hand when played', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD], activeDon: 3, character: [{ cardId: SAI, playedOnTurn: 0 }] },
    { character: [{ cardId: BELLAMY, playedOnTurn: 0 }, { cardId: MARCO, playedOnTurn: 0 }] },
  );
  const south = engine.asSouth();

  south.play(CARD);
  const step = south.pendingDecision('effectTargetSelection').steps[0];
  const offered = step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
  assert.deepEqual(offered, [BELLAMY], 'not the cost 3 Character, nor its own player\'s cost 2 Character');
  south.chooseTargets(BELLAMY);

  const north = engine.getView('north').players.north;
  assert.deepEqual(north.characters.filter((c) => c).map((c) => c!.cardId), [MARCO]);
  assert.equal(north.hand.length, 1, 'Bellamy is back in its owner\'s hand');
});

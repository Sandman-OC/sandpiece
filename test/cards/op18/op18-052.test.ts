// OP18-052 Mr.5 & Miss.Valentine, Character. What its printed text promises:
// - with at least one DON!! given to it, it has 1000 more power;
// - when played, its player may play a Character card from hand whose types
//   include Baroque Works and whose cost is 3 or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-052'; // cost 5, 4000 base power
const DOUBLEFINGER = 'OP01-080'; // Baroque Works, cost 3, only an On K.O.
const ACCELEGATOR = 'OP18-043'; // Baroque Works, cost 4, no effect
const BELLAMY = 'OP01-076'; // Dressrosa, cost 2, no effect

test('OP18-052 has 1000 more power with a DON!! given', () => {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: CARD, playedOnTurn: 0 }], activeDon: 1 }, {});
  engine.asSouth().attachDon(CARD, 1);
  assert.equal(engine.getView('south').players.south.characters[0]!.power, 6000, '4000 + 1000 for the DON!! + 1000');
});

test('OP18-052 plays a Baroque Works Character of cost 3 or less from hand when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD, DOUBLEFINGER, ACCELEGATOR, BELLAMY], activeDon: 5 }, {});
  const south = engine.asSouth();

  south.play(CARD);
  const step = south.pendingDecision('effectPlaySelection').steps.find((s) => s.kind === 'selectEntity');
  const offered = step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
  assert.deepEqual(offered, [DOUBLEFINGER], 'neither the cost 4 Baroque Works Character nor the Dressrosa one');
  south.choosePlay(DOUBLEFINGER);

  assert.deepEqual(south.view().players.south.characters.filter((c) => c).map((c) => c!.cardId), [CARD, DOUBLEFINGER]);
});

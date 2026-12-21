// OP18-048 Mr.1 & Miss Doublefinger, Character. What its printed text promises:
// - it has Rush, so it can attack the turn it is played;
// - when played, its player may play a Character card from hand whose types
//   include Baroque Works and whose cost is 5 or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-048'; // cost 6
const CROCODILE_5 = 'OP02-053'; // Former Baroque Works, cost 5, no effect
const CROCODILE_6 = 'OP12-069'; // Baroque Works, cost 6
const KRIEG = 'OP01-066'; // Krieg Pirates, cost 4, no effect

test('OP18-048 plays a Baroque Works Character of cost 5 or less from hand when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD, CROCODILE_5, CROCODILE_6, KRIEG], activeDon: 6 }, {});
  const south = engine.asSouth();

  south.play(CARD);
  const step = south.pendingDecision('effectPlaySelection').steps.find((s) => s.kind === 'selectEntity');
  const offered = step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
  assert.deepEqual(offered, [CROCODILE_5], 'neither the cost 6 Crocodile nor the Krieg Pirates Character');
  south.choosePlay(CROCODILE_5);

  const field = south.view().players.south.characters.filter((c) => c).map((c) => c!.cardId);
  assert.deepEqual(field, [CARD, CROCODILE_5]);
  assert.equal(south.view().players.south.activeDon, 0, 'the played Character cost nothing more');
});

test('OP18-048 can attack on the turn it is played', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD], activeDon: 6 }, {});
  const south = engine.asSouth();
  south.play(CARD);
  if (south.hasPendingChoice()) south.chooseNoPlay();
  const lifeBefore = engine.getView('north').players.north.lifeCount;

  south.attack(CARD, engine.leader('north'));

  assert.equal(engine.getView('north').players.north.lifeCount, lifeBefore - 1, 'its 6000 power hit the 5000 Leader');
});

// OP18-065 Saint Gunko, Character. What its printed text promises:
// - it has Blocker;
// - when played, its player may return 1 DON!! to the DON!! deck to play up to one
//   Celestial Dragons Character card with 6000 power or less from their trash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-065'; // cost 10
const JALMAC = 'OP13-085'; // Celestial Dragons, 4000 power, no effect
const FIVE_ELDERS = 'OP13-082'; // Celestial Dragons, 12000 power
const KRIEG = 'OP01-066'; // Krieg Pirates, 6000 power
const URASHIMA = 'OP01-092'; // 9000 power, no effect

test('OP18-065 returns 1 DON!! to play a Celestial Dragons Character of 6000 power or less from the trash', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD], activeDon: 10, donDeckCount: 0, trash: [JALMAC, FIVE_ELDERS, KRIEG] },
    {},
  );
  const south = engine.asSouth();

  south.play(CARD);
  south.acceptOptional();
  if (engine.getView('south').decisions[0]?.steps[0]?.kind === 'payCost') south.choose('effectCostReturnDon', ['rested-don:0']);
  assert.equal(engine.getState().players.south.donDeckCount, 1, '1 DON!! went back to the DON!! deck');
  const step = south.pendingDecision('effectPlaySelection').steps.find((s) => s.kind === 'selectEntity');
  const offered = step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
  assert.deepEqual(offered, [JALMAC], 'neither the 12000 power one nor the Krieg Pirates one');
  south.choosePlay(JALMAC);

  assert.deepEqual(south.view().players.south.characters.filter((c) => c).map((c) => c!.cardId), [CARD, JALMAC]);
});

test('OP18-065 can block', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: CARD, playedOnTurn: 0 }] },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(URASHIMA, engine.leader('south'));
  engine.asSouth().chooseBlocker(CARD);
  assert.equal(engine.getView('south').players.south.lifeCount, 4, 'the Leader kept its Life');
  assert.ok(engine.getView('south').players.south.characters.some((c) => c?.cardId === CARD), 'the 11000 power blocker survived');
});

// P-154 Monkey.D.Luffy, Character. What its printed text promises:
// - when played, its player may rest 3 DON!!; if they do and their Leader is
//   Portgas.D.Ace, they may play a Portgas.D.Ace of 8000 power or less from
//   hand without paying its cost.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const LUFFY = 'P-154'; // cost 6
const ACE_LEADER = 'OP03-001';
const OTHER_LEADER = 'OP13-001'; // Monkey.D.Luffy
const SMALL_ACE = 'P-119'; // Portgas.D.Ace, 6000 power, no effect
const BIG_ACE = 'OP07-119'; // Portgas.D.Ace, 10000 power

function playLuffy(leaderCardId: string) {
  const engine = OnePieceTestEngine.create({ leaderCardId, hand: [LUFFY, SMALL_ACE, BIG_ACE], activeDon: 9 }, {});
  engine.playCard(LUFFY, 'south');
  engine.acceptLeadingOptional('south');
  return engine;
}

test('P-154 rests 3 DON!! to play a Portgas.D.Ace of 8000 power or less under an Ace Leader', () => {
  const engine = playLuffy(ACE_LEADER);
  const smallAce = engine.findCardInZone('south', 'hand', SMALL_ACE);
  const bigAce = engine.findCardInZone('south', 'hand', BIG_ACE);

  const south = engine.getState().players.south;
  assert.equal(south.activeDon, 0, '6 DON!! paid for Luffy and 3 rested for the effect');
  assert.equal(south.restedDon, 9);

  const pick = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a play pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [smallAce], 'the 10000-power Ace is not offered');
  engine.asSouth().choosePlay(smallAce);

  const after = engine.getState().players.south;
  assert.ok(after.characterArea.includes(smallAce), 'the chosen Ace is on the field');
  assert.deepEqual(after.hand, [bigAce]);
  assert.equal(after.restedDon, 9, 'the Ace cost nothing more');
});

test('P-154 plays nothing under a Leader that is not Portgas.D.Ace', () => {
  const engine = playLuffy(OTHER_LEADER);

  assert.equal(engine.hasPendingChoice('south'), false, 'no play is offered');
  const south = engine.getState().players.south;
  assert.equal(south.hand.length, 2, 'both Aces stay in hand');
  assert.equal(south.characterArea.filter(Boolean).length, 1);
});

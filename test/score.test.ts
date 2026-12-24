// The position score's weights, a parameter so Pro's can be tuned by
// self-play while every other level keeps the score it had, as the approved
// plan for a stronger Pro asks: Hard stays a fixed yardstick. The tuned
// weights read a hand's counters, [Blocker]s and active DON!!, which the
// score did not read before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestMatchState } from '@tcg/op-engine';
import type { Match } from '../src/engine/adapter.ts';
import { evaluate, features, HARD_WEIGHTS, PRO_WEIGHTS } from '../src/bots/evaluate.ts';
import { decide } from '../src/bots/decide.ts';
import { botRequest } from '../src/bots/host.ts';

// Zoro (red) against Crocodile (blue), with no DON!! given, so no Leader
// effect changes a Character's power. South's Characters: Ussop (OP01-018,
// cost 4, 6000) and Tony Tony Chopper (ST01-006, cost 1, 1000, [Blocker]);
// its hand counters 2000 (ST01-011) and 1000 (ST01-007). North's: a rested
// cost 7, 7000 Character (ST03-009), and a 2000 counter (ST03-005) in hand.
const position = () =>
  createTestMatchState(
    {
      leaderCardId: 'ST01-001',
      character: [{ cardId: 'OP01-018' }, { cardId: 'ST01-006' }],
      hand: [{ cardId: 'ST01-011' }, { cardId: 'ST01-007' }],
      life: 3,
      activeDon: 2,
    },
    {
      leaderCardId: 'ST03-001',
      character: [{ cardId: 'ST03-009', rested: true }],
      hand: [{ cardId: 'ST03-005' }],
      life: 4,
      activeDon: 0,
    },
    { activeSeat: 'south', seed: 'score' },
  );

test("the score reads each side's Life, hand, counters in hand, Characters, [Blocker]s and active DON!!", () => {
  const [south, north] = features(position(), 'south');
  assert.deepEqual(south, { life: 3, hand: 2, handCounter: 3, characters: 2, cost: 5, power: 7000, rested: 0, blockers: 1, activeDon: 2 });
  assert.deepEqual(north, { life: 4, hand: 1, handCounter: 2, characters: 1, cost: 7, power: 7000, rested: 1, blockers: 0, activeDon: 0 });
});

test('every level but pro scores a position as the score did before its weights were tuned', () => {
  // Worked by hand from the score's constants as they stood: Life worth 5000,
  // 9000, 12000, 14500 for 1 to 4 cards, the other player's times 1.1; 900 a
  // card in hand; 1200 a Character, 350 a point of cost, a quarter of its
  // power, 400 off when rested; nothing for counters, [Blocker]s or DON!!.
  // South: 12000 - 15950 + 1800 - 900 + (4100 + 1800) - (5400 - 400).
  // 1.1 has no exact binary form, so the score is a hair off a whole number.
  for (const score of [evaluate(position(), 'south'), evaluate(position(), 'south', HARD_WEIGHTS)]) {
    assert.ok(Math.abs(score - -2150) < 1e-6, `scored ${score}`);
  }
});

test('hard ignores score weights a request carries, which only pro reads', () => {
  const match: Match = { state: position() };
  const budget = { ms: Infinity, steps: 40 };
  const strange = { ...PRO_WEIGHTS, handCard: -50000, characterBase: -50000 };
  for (const level of ['hard', 'pro-sampling'] as const) {
    const plain = decide(botRequest(match, 'south', level, 'weights', { budget }));
    const weighted = decide({ ...botRequest(match, 'south', level, 'weights', { budget }), weights: strange });
    assert.deepEqual(weighted.decision, plain.decision, level);
    assert.equal(weighted.stats.lines, plain.stats.lines, level);
  }
});

// The lethal solver, from the approved plan's puzzles-and-mods part: it
// proves a puzzle has a winning line against the opponent's best defence and
// counts the lines, finds none where there is none, and answers an attack
// the way that saves the opponent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyMove, legalMoves } from '../src/engine/adapter.ts';
import type { LethalPuzzleSpec } from '../src/mods/api.ts';
import swordsDrawn from '../mods/starter/puzzles/02-swords-drawn.ts';
import { describeMove } from '../src/puzzles/describe.ts';
import { DEFENDER, PLAYER, puzzleMatch } from '../src/puzzles/position.ts';
import { LethalSolver, prove } from '../src/puzzles/solver.ts';

// The opponent is at 0 Life with nothing in hand and no Characters, so any
// one attack on its Leader wins. The Leader and the Character are the only
// attackers and there is no DON!! to give: exactly two winning lines.
const openGoal: LethalPuzzleSpec = {
  id: 'open-goal',
  title: 'Open goal',
  summary: 'Any hit wins.',
  difficulty: 1,
  turn: { number: 3, youWentFirst: true },
  goal: 'win-this-turn',
  you: { leader: 'ST01-001', characters: ['ST01-008'], life: 4, don: { active: 0 } },
  opponent: { leader: 'ST02-001', life: 0, don: { active: 0 } },
  showOpponentHand: true,
  hint: 'Attack.',
};

test('the solver counts each winning line once, whatever order its moves come in', () => {
  const proof = prove(puzzleMatch(openGoal), PLAYER);
  assert.equal(proof.win, true);
  assert.equal(proof.lines, 2);
  // At 1 Life the opponent needs both attacks, in either order: one line.
  // Its Life card is the filler card, which has no counter to play.
  const twoHits = prove(puzzleMatch({ ...openGoal, opponent: { ...openGoal.opponent, life: 1 } }), PLAYER);
  assert.equal(twoHits.win, true);
  assert.equal(twoHits.lines, 1);
});

test('the solver finds no win when the opponent can stop every attack that would end it', () => {
  // Swords drawn's opponent at 1 Life with two 2000 counters: three attackers
  // of 5000 into a 5000 Leader, two of them countered, land only one hit.
  const twoCounters: LethalPuzzleSpec = {
    ...swordsDrawn,
    opponent: { ...swordsDrawn.opponent, hand: ['ST01-011', 'ST01-011'] },
  };
  const proof = prove(puzzleMatch(twoCounters), PLAYER);
  assert.equal(proof.win, false);
  assert.equal(proof.lines, 0);
  assert.equal(proof.line, null);
});

test('the opponent counters the attack it would otherwise lose to', () => {
  // At 0 Life with a 2000 counter in hand, against one 5000 attacker and a
  // 5000 Leader: taking the hit loses, and the counter stops the only attack.
  const lastStand: LethalPuzzleSpec = {
    ...openGoal,
    you: { ...openGoal.you, characters: [] },
    opponent: { ...openGoal.opponent, hand: ['ST01-011'] },
  };
  const start = puzzleMatch(lastStand);
  const solver = new LethalSolver(start, PLAYER);
  assert.equal(solver.outcome(start).win, false);
  const attack = legalMoves(start, PLAYER).find((m) => m.command.type === 'declareAttack')!;
  let match = applyMove(start, attack.command).match;
  let answer = solver.bestDefence(match);
  // The opponent may be asked first whether to block, with nothing to block with.
  while (answer && !/Counter/.test(answer.label)) {
    match = applyMove(match, answer.command).match;
    answer = solver.bestDefence(match);
  }
  assert.equal(answer?.seat, DEFENDER);
  assert.match(describeMove(answer!), /Counter step: Brook/);
});

test('a beaten opponent still spends its counter rather than lose to the next hit', () => {
  // Swords drawn after the Leader's hit: at 0 Life against Nico Robin, taking
  // the hit loses on the spot, and the counter leaves the attacker a harder
  // win (giving the DON!! so Vivi hits). The opponent loses either way, but a
  // puzzle's opponent makes the attacker find the harder win.
  const start = puzzleMatch(swordsDrawn);
  const solver = new LethalSolver(start, PLAYER);
  const line = solver.line(start)!.map((step) => describeMove(step.move));
  assert.deepEqual(line, [
    'Attack with Roronoa Zoro at the Leader',
    'The opponent takes the Counter step: none',
    'Attack with Nico Robin at the Leader',
    'The opponent takes the Counter step: Brook (+2000)',
    'Attach DON!! to leader',
    'Attack with Nefeltari Vivi at the Leader',
  ]);
});

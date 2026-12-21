// Rung 2: a puzzle with exactly one winning line: every other way to play
// the turn loses to the opponent's best answers.
import { prove } from '../../src/puzzles/solver.ts';
import { PLAYER, puzzleMatch } from '../../src/puzzles/position.ts';
import { fail, pass, type Rung } from '../ladder.ts';

export const ID = 'one-answer';

export const rung: Rung = {
  number: 2,
  title: 'A puzzle with one answer',
  folder: '2-one-answer-puzzle',
  async check(ladder) {
    const problems = ladder.problems();
    if (problems.length) return fail(...problems);
    const found = ladder.puzzle(ID);
    if (typeof found === 'string') return fail(found);
    // Counting stops at 2: past one line the puzzle fails however many there are.
    const proof = prove(puzzleMatch(found.puzzle), PLAYER, { cap: 2 });
    if (!proof.win) return fail(`${found.file}: the solver found no way to win this turn against the opponent's best answers.`);
    if (proof.lines > 1) {
      return fail(`${found.file}: there is more than one winning line; npm run solve:puzzles -- --puzzles practice/${ID} counts them.`);
    }
    if (!(proof.line ?? []).some((step) => step.seat !== PLAYER)) {
      return fail(`${found.file}: the opponent never has an answer to make; give it a blocker, a counter or a [Trigger] to play.`);
    }
    return pass(`${found.file}: exactly one winning line.`);
  },
};

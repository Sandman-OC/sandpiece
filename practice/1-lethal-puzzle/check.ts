// Rung 1: a lethal puzzle of your own, which the solver proves can be won
// this turn, and where the opponent has an answer to make on the way.
import { prove } from '../../src/puzzles/solver.ts';
import { PLAYER, puzzleMatch } from '../../src/puzzles/position.ts';
import { fail, pass, type Rung } from '../ladder.ts';

export const ID = 'my-lethal';

export const rung: Rung = {
  number: 1,
  title: 'A lethal puzzle',
  folder: '1-lethal-puzzle',
  async check(ladder) {
    const problems = ladder.problems();
    if (problems.length) return fail(...problems);
    const found = ladder.puzzle(ID);
    if (typeof found === 'string') return fail(found);
    const proof = prove(puzzleMatch(found.puzzle), PLAYER, { cap: 1 });
    if (!proof.win) return fail(`${found.file}: the solver found no way to win this turn against the opponent's best answers.`);
    const answers = (proof.line ?? []).filter((step) => step.seat !== PLAYER).length;
    if (answers === 0) {
      return fail(`${found.file}: the opponent never has an answer to make; give it a blocker, a counter or a [Trigger] to play.`);
    }
    return pass(`${found.file}: winnable this turn, and the opponent answers ${answers} time${answers === 1 ? '' : 's'} on the way.`);
  },
};

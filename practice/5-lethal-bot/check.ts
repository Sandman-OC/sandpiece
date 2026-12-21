// Rung 5: a bot that finds lethal: given the starter puzzles to play, it wins
// most of them against the solver's best defence, seeing only its own seat.
import { botSolves, fail, pass, type Rung } from '../ladder.ts';

export const ID = 'finisher';
export const SOLVES_NEEDED = 6;

export const rung: Rung = {
  number: 5,
  title: 'A bot that finds lethal',
  folder: '5-lethal-bot',
  async check(ladder) {
    const problems = ladder.problems();
    if (problems.length) return fail(...problems);
    const found = ladder.bot(ID);
    if (typeof found === 'string') return fail(found);
    const puzzles = ladder.starterPuzzles();
    const solved: string[] = [];
    const missed: string[] = [];
    for (const puzzle of puzzles) {
      const result = botSolves(found.bot, puzzle);
      if (result.solved) solved.push(puzzle.puzzle.title);
      else missed.push(result.why ? `${puzzle.puzzle.title} (${result.why})` : puzzle.puzzle.title);
    }
    const line = `${found.file}: solved ${solved.length} of ${puzzles.length} starter puzzles.`;
    const notes = missed.length ? [`Missed: ${missed.join('; ')}.`] : [];
    return solved.length >= SOLVES_NEEDED ? pass(line, ...notes) : fail(`${line} It needs ${SOLVES_NEEDED}.`, ...notes);
  },
};

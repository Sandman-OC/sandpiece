// Rung 4: a bot that weighs its moves by the positions they lead to, and so
// beats a bot that only attacks.
import { fail, pass, percent, type Rung } from '../ladder.ts';

export const ID = 'scorer';
export const GAMES = 10;
export const WINS_NEEDED = 6;

export const rung: Rung = {
  number: 4,
  title: 'A bot that scores positions',
  folder: '4-scoring-bot',
  async check(ladder) {
    const problems = ladder.problems();
    if (problems.length) return fail(...problems);
    const found = ladder.bot(ID);
    if (typeof found === 'string') return fail(found);
    const { tally } = await ladder.match(found.key, 'starter/attack-first', GAMES, 'practice-4');
    if (tally.forfeits.length) return fail(`${found.file}: ${tally.forfeits[0]!.reason}.`);
    const line = `${found.file}: won ${tally.aWins} of ${GAMES} games against starter/attack-first (${percent(tally.rate)} of decided games).`;
    return tally.aWins >= WINS_NEEDED ? pass(line) : fail(`${line} It needs ${WINS_NEEDED}.`);
  },
};

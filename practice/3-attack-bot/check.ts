// Rung 3: a bot that attacks: it never ends its turn while it could still
// attack, and it beats the starter mod's random bot.
import { legalMoves } from '../../src/engine/adapter.ts';
import { couldAttack, fail, pass, percent, type Rung } from '../ladder.ts';

export const ID = 'attacker';
export const GAMES = 10;
export const WINS_NEEDED = 8;

export const rung: Rung = {
  number: 3,
  title: 'A bot that attacks',
  folder: '3-attack-bot',
  async check(ladder) {
    const problems = ladder.problems();
    if (problems.length) return fail(...problems);
    const found = ladder.bot(ID);
    if (typeof found === 'string') return fail(found);
    let passedUp = 0;
    const { tally } = ladder.watch(found.key, 'starter/random', GAMES, 'practice-3', (d) => {
      if (d.bot !== found.key || d.command.type !== 'endTurn') return;
      if (couldAttack(d.match, d.seat, legalMoves(d.match, d.seat))) passedUp++;
    });
    if (tally.forfeits.length) return fail(`${found.file}: ${tally.forfeits[0]!.reason}.`);
    if (passedUp > 0) return fail(`${found.file}: ended its turn ${passedUp} time${passedUp === 1 ? '' : 's'} while it could still attack.`);
    const line = `${found.file}: won ${tally.aWins} of ${GAMES} games against starter/random (${percent(tally.rate)} of decided games).`;
    return tally.aWins >= WINS_NEEDED ? pass(line) : fail(`${line} It needs ${WINS_NEEDED}.`);
  },
};

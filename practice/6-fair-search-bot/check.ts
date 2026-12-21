// Rung 6: a search bot that plays fair. It decides from its own seat's view
// alone, the same way each time it is given the same view; it weighs its
// moves across more than one guess of the cards it cannot see; and it holds
// its own against the built-in medium level.
import { askModBot } from '../../src/arena/arena.ts';
import { legalMoves } from '../../src/engine/adapter.ts';
import type { BotContext, ModBot } from '../../src/mods/api.ts';
import { fail, pass, percent, type Rung } from '../ladder.ts';

export const ID = 'searcher';
export const GAMES = 8;
export const WINS_NEEDED = 3;
// How many of the bot's choices in a game against the easy level are asked again.
const CHOICES_CHECKED = 12;

// The bot, counting the guesses it deals itself.
function counting(bot: ModBot, counter: { guesses: number }): ModBot {
  return {
    ...bot,
    choose(context: BotContext) {
      const watched: BotContext = Object.create(context, {
        guess: { value: () => (counter.guesses++, context.guess()) },
      });
      return bot.choose(watched);
    },
  };
}

export const rung: Rung = {
  number: 6,
  title: 'A search bot that plays fair',
  folder: '6-fair-search-bot',
  async check(ladder) {
    const problems = ladder.problems();
    if (problems.length) return fail(...problems);
    const found = ladder.bot(ID);
    if (typeof found === 'string') return fail(found);

    let asked = 0;
    let changed = 0;
    let fewGuesses = 0;
    const counter = { guesses: 0 };
    const watched = counting(found.bot, counter);
    ladder.watch(found.key, 'level/easy', 1, 'practice-6', (d) => {
      if (d.bot !== found.key || asked >= CHOICES_CHECKED || legalMoves(d.match, d.seat).length < 2) return;
      asked++;
      const seed = `practice-6:again:${asked}`;
      counter.guesses = 0;
      const first = askModBot(watched, d.match, d.seat, seed);
      const guesses = counter.guesses;
      const second = askModBot(watched, d.match, d.seat, seed);
      if (JSON.stringify(first) !== JSON.stringify(second)) changed++;
      if (guesses < 2) fewGuesses++;
    });
    if (changed > 0) {
      return fail(
        `${found.file}: asked twice with the same view and seed, it answered differently ${changed} of ${asked} times; take every random number from random() or guess().`,
      );
    }
    if (fewGuesses > 0) {
      return fail(`${found.file}: weighed ${fewGuesses} of ${asked} choices in fewer than two guesses of the hidden cards; call guess() at least twice.`);
    }

    const { tally } = await ladder.match(found.key, 'level/medium', GAMES, 'practice-6');
    if (tally.forfeits.length) return fail(`${found.file}: ${tally.forfeits[0]!.reason}.`);
    const fair = `${found.file}: answered the same way twice at each of ${asked} choices, each weighed across two or more guesses.`;
    const line = `${found.file}: won ${tally.aWins} of ${GAMES} games against the medium level (${percent(tally.rate)} of decided games).`;
    return tally.aWins >= WINS_NEEDED ? pass(fair, line) : fail(`${line} It needs ${WINS_NEEDED}.`, fair);
  },
};

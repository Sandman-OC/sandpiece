// Rung 6: weighs each move across several guesses of the hidden cards, never
// the cards themselves: it plays the move in each guess, lets the opponent
// answer, and keeps the move whose positions score best on average.
import { defineBot, sim, type Match, type Seat } from '@sandpiece/mod-api';
import { worth } from './scorer.ts';

const GUESSES = 3;
const MAX_CANDIDATES = 12;

// Plays the opponent's answers (its first listed move) until the seat may
// choose again or the game ends.
function settle(match: Match, seat: Seat): Match {
  let current = match;
  for (let i = 0; i < 20; i++) {
    const toMove = sim.toMove(current);
    if (!toMove || toMove === seat) return current;
    const answer = sim.moves(current, toMove)[0];
    const next = answer ? sim.play(current, answer.command) : null;
    if (!next) return current;
    current = next;
  }
  return current;
}

export default defineBot({
  id: 'searcher',
  name: 'Searcher',
  description: 'Weighs each move across three guesses of the cards it cannot see.',
  choose({ moves, seat, guess }) {
    if (moves.length === 1) return moves[0]!;
    const guesses = Array.from({ length: GUESSES }, () => guess());
    const candidates = moves.filter((m) => m.command.type !== 'endTurn').slice(0, MAX_CANDIDATES);
    let best = moves.find((m) => m.command.type === 'endTurn') ?? moves[0]!;
    let bestScore = -Infinity;
    for (const move of candidates) {
      let total = 0;
      for (const match of guesses) {
        const next = sim.play(match, move.command);
        total += next ? worth(settle(next, seat), seat) : -1e6;
      }
      if (total / GUESSES > bestScore) [best, bestScore] = [move, total / GUESSES];
    }
    return best;
  },
});

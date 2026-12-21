// Rung 4: tries every move in one guess of the hidden cards and keeps the one
// whose position scores best.
import { defineBot, sim, type Match, type Seat } from '@sandpiece/mod-api';

export function worth(match: Match, seat: Seat): number {
  if (sim.finished(match)) return sim.winner(match) === seat ? 1e9 : -1e9;
  return sim.score(match, seat);
}

export default defineBot({
  id: 'scorer',
  name: 'Scorer',
  description: 'Plays the move whose position scores best, in one guess of the hidden cards.',
  choose({ moves, seat, guess }) {
    if (moves.length === 1) return moves[0]!;
    const match = guess();
    let best = moves[0]!;
    let bestScore = -Infinity;
    for (const move of moves) {
      // Ending the turn early gives away attacks; it is kept for last.
      if (move.command.type === 'endTurn' && moves.length > 1) continue;
      const next = sim.play(match, move.command);
      const score = next ? worth(next, seat) : -Infinity;
      if (score > bestScore) [best, bestScore] = [move, score];
    }
    return best;
  },
});

// Rung 5: on its own turn, searches one guess of the hidden cards for a line
// that wins this turn whatever the opponent answers, and plays it; with none
// found it attacks like the attacker.
import { defineBot, sim, type Match, type Seat } from '@sandpiece/mod-api';
import { attackFirst } from './attacker.ts';

// Positions weighed per move asked for; past it the search gives up.
const BUDGET = 400;

class OutOfTime extends Error {}

function forcedWin(match: Match, seat: Seat, turn: number, budget: { left: number }): boolean {
  if (sim.finished(match)) return sim.winner(match) === seat;
  if (match.state.turnNumber !== turn) return false;
  const toMove = sim.toMove(match);
  if (!toMove) return false;
  if (--budget.left < 0) throw new OutOfTime();
  const moves = sim.moves(match, toMove);
  const next = (command: (typeof moves)[number]['command']) => sim.play(match, command);
  if (toMove === seat) {
    return moves.some((m) => {
      if (m.command.type === 'endTurn') return false;
      const after = next(m.command);
      return after !== null && forcedWin(after, seat, turn, budget);
    });
  }
  return moves.every((m) => {
    const after = next(m.command);
    return after === null || forcedWin(after, seat, turn, budget);
  });
}

export default defineBot({
  id: 'finisher',
  name: 'Finisher',
  description: 'Finds a win this turn when one is there; otherwise attacks.',
  choose({ moves, seat, guess }) {
    const match = guess();
    const turn = match.state.turnNumber;
    if (match.state.activeSeat === seat) {
      const budget = { left: BUDGET };
      try {
        for (const move of moves) {
          if (move.command.type === 'endTurn') continue;
          const after = sim.play(match, move.command);
          if (after && forcedWin(after, seat, turn, budget)) return move;
        }
      } catch (error) {
        if (!(error instanceof OutOfTime)) throw error;
      }
    }
    return attackFirst(moves);
  },
});

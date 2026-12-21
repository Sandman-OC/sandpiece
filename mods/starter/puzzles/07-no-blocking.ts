import { defineLethalPuzzle } from '@sandpiece/mod-api';

export default defineLethalPuzzle({
  id: 'no-blocking',
  title: 'No blocking',
  summary: 'Two blockers and a counter stand between you and a win, with no Life behind them.',
  difficulty: 3,
  turn: { number: 6, youWentFirst: false },
  goal: 'win-this-turn',
  you: {
    leader: 'ST01-001', // Monkey.D.Luffy
    characters: ['ST01-012'], // Monkey.D.Luffy 6000
    life: 2,
    don: { active: 2 },
  },
  opponent: {
    leader: 'ST03-001', // Crocodile
    characters: ['ST01-006', 'OP01-019'], // Tony Tony.Chopper and Bartolomeo, both blockers
    hand: ['ST01-009'], // Nefeltari Vivi, a 1000 counter
    life: 0,
    don: { active: 0 },
  },
  showOpponentHand: true,
  hint: 'With two DON!! on him, your Luffy cannot be blocked.',
});

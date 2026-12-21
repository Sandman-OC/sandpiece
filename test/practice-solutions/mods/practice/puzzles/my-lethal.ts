import { defineLethalPuzzle } from '@sandpiece/mod-api';

export default defineLethalPuzzle({
  id: 'my-lethal',
  title: 'Three swings',
  summary: 'Three attackers, one counter, one Life. Make the counter count for nothing.',
  difficulty: 1,
  turn: { number: 5, youWentFirst: true },
  goal: 'win-this-turn',
  you: {
    leader: 'ST01-001', // Monkey.D.Luffy
    characters: ['ST01-008', 'ST01-009'], // Nico Robin, Nefeltari Vivi
    life: 3,
    don: { active: 2 },
  },
  opponent: {
    leader: 'ST02-001', // Eustass"Captain"Kid
    hand: ['ST01-011'], // Brook, a 2000 counter
    life: 1,
    don: { active: 0 },
  },
  showOpponentHand: true,
  hint: 'Vivi needs one DON!! to reach the Leader.',
});

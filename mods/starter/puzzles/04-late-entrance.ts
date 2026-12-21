import { defineLethalPuzzle } from '@sandpiece/mod-api';

export default defineLethalPuzzle({
  id: 'late-entrance',
  title: 'Late entrance',
  summary: 'An empty board, four DON!! and one card in hand. Your opponent is at 1 Life.',
  difficulty: 2,
  turn: { number: 7, youWentFirst: true },
  goal: 'win-this-turn',
  you: {
    leader: 'ST01-001', // Monkey.D.Luffy
    hand: ['ST01-004'], // Sanji
    life: 3,
    don: { active: 4 },
  },
  opponent: {
    leader: 'ST02-001', // Eustass"Captain"Kid
    hand: ['ST01-009'], // Nefeltari Vivi, a 1000 counter
    life: 1,
    don: { active: 0 },
  },
  showOpponentHand: true,
  hint: 'Sanji can attack at once with enough DON!! on him, and your Leader can lend him a rested one.',
});

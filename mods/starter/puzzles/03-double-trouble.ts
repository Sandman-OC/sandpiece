import { defineLethalPuzzle } from '@sandpiece/mod-api';

export default defineLethalPuzzle({
  id: 'double-trouble',
  title: 'Double trouble',
  summary: 'Your opponent is at 1 Life with a counter in hand. You have two attackers and two DON!!.',
  difficulty: 2,
  turn: { number: 5, youWentFirst: true },
  goal: 'win-this-turn',
  you: {
    leader: 'OP01-001', // Roronoa Zoro
    characters: ['OP01-121'], // Yamato, with Double Attack
    life: 4,
    don: { active: 2 },
  },
  opponent: {
    leader: 'ST03-001', // Crocodile
    hand: ['ST01-009'], // Nefeltari Vivi, a 1000 counter
    life: 1,
    don: { active: 0 },
  },
  showOpponentHand: true,
  hint: 'One of your attackers deals 2 damage with a single hit.',
});

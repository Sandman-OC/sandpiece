import { defineLethalPuzzle } from '@sandpiece/mod-api';

export default defineLethalPuzzle({
  id: 'swords-drawn',
  title: 'Swords drawn',
  summary: 'One DON!!, three attackers and a 2000 counter in the way. Two hits win.',
  difficulty: 1,
  turn: { number: 6, youWentFirst: false },
  goal: 'win-this-turn',
  you: {
    leader: 'OP01-001', // Roronoa Zoro
    characters: ['ST01-008', 'ST01-009'], // Nico Robin 5000, Nefeltari Vivi 4000
    life: 2,
    don: { active: 1 },
  },
  opponent: {
    leader: 'ST03-001', // Crocodile
    hand: ['ST01-011'], // Brook, a 2000 counter
    life: 1,
    don: { active: 0 },
  },
  showOpponentHand: true,
  hint: 'Where your one DON!! goes matters: your Leader shares its strength while a DON!! is attached to it.',
});

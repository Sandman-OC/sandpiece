import { defineLethalPuzzle } from '@sandpiece/mod-api';

export default defineLethalPuzzle({
  id: 'unseen-hand',
  title: 'Unseen hand',
  summary: 'Your opponent holds one card you cannot see. Win however it turns out.',
  difficulty: 4,
  turn: { number: 5, youWentFirst: true },
  goal: 'win-this-turn',
  you: {
    leader: 'ST01-001', // Monkey.D.Luffy
    characters: ['ST01-005', 'ST01-008'], // Jinbe 5000, Nico Robin 5000
    life: 3,
    don: { active: 1 },
  },
  opponent: {
    leader: 'ST06-001', // Sakazuki
    hand: ['ST01-011'],
    life: 1,
    don: { active: 0 },
  },
  showOpponentHand: false,
  hint: 'Jinbe lends power to a crewmate when he attacks with a DON!! on him. Plan for the biggest counter they could hold.',
});

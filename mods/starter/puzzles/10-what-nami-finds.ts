import { defineLethalPuzzle } from '@sandpiece/mod-api';

export default defineLethalPuzzle({
  id: 'what-nami-finds',
  title: 'What Nami finds',
  summary: 'An empty board and Nami in hand. You know the top five cards of your deck.',
  difficulty: 5,
  turn: { number: 7, youWentFirst: true },
  goal: 'win-this-turn',
  you: {
    leader: 'ST01-001', // Monkey.D.Luffy
    hand: ['OP01-016'], // Nami
    // Karoo, Roronoa Zoro (with Rush), Nefeltari Vivi, Nico Robin, Franky.
    deckTop: ['ST01-003', 'OP01-025', 'ST01-009', 'ST01-008', 'ST01-010'],
    life: 3,
    don: { active: 5 },
  },
  opponent: {
    leader: 'ST06-001', // Sakazuki
    hand: ['ST01-009'], // Nefeltari Vivi, a 1000 counter
    life: 1,
    don: { active: 0 },
  },
  showOpponentHand: true,
  hint: 'Nami fetches a Straw Hat from the top of your deck. Pick one who can attack this turn.',
});

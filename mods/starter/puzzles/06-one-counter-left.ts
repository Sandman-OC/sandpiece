import { defineLethalPuzzle } from '@sandpiece/mod-api';

export default defineLethalPuzzle({
  id: 'one-counter-left',
  title: 'One counter left',
  summary: 'Your opponent kept one DON!! back for a counter Event. Three attackers, two hits needed.',
  difficulty: 3,
  turn: { number: 5, youWentFirst: true },
  goal: 'win-this-turn',
  you: {
    leader: 'ST01-001', // Monkey.D.Luffy
    characters: ['ST01-010', 'ST01-008'], // Franky 6000, Nico Robin 5000
    life: 3,
    don: { active: 1 },
  },
  opponent: {
    leader: 'ST02-001', // Eustass"Captain"Kid
    hand: ['ST01-014'], // Guard Point, a +3000 counter Event
    life: 1,
    don: { active: 1 },
  },
  showOpponentHand: true,
  hint: 'They can stop one attack, and only one. Make every attack worth stopping.',
});

import { defineLethalPuzzle } from '@sandpiece/mod-api';

export default defineLethalPuzzle({
  id: 'clear-the-way',
  title: 'Clear the way',
  summary: 'A blocker guards your opponent’s last Life card. Two hits win.',
  difficulty: 2,
  turn: { number: 5, youWentFirst: true },
  goal: 'win-this-turn',
  you: {
    leader: 'ST01-001', // Monkey.D.Luffy
    characters: ['ST01-010'], // Franky 6000
    hand: ['ST01-015'], // Gum-Gum Jet Pistol
    life: 2,
    don: { active: 4 },
  },
  opponent: {
    leader: 'ST06-001', // Sakazuki
    characters: ['OP02-018'], // Marco, a 5000 blocker
    life: 1,
    don: { active: 0 },
  },
  showOpponentHand: true,
  hint: 'Deal with the blocker before anyone swings.',
});

import { defineLethalPuzzle } from '@sandpiece/mod-api';

export default defineLethalPuzzle({
  id: 'last-life-bites',
  title: 'The last Life bites back',
  summary: 'Your opponent’s last Life card is Gum-Gum Jet Pistol, whose [Trigger] can K.O. one of your Characters when it is taken.',
  difficulty: 4,
  turn: { number: 7, youWentFirst: true },
  goal: 'win-this-turn',
  you: {
    leader: 'ST01-001', // Monkey.D.Luffy
    characters: ['ST01-010', 'ST01-008'], // Franky 6000, Nico Robin 5000
    life: 3,
    don: { active: 2 },
  },
  opponent: {
    leader: 'ST06-001', // Sakazuki
    hand: ['ST01-009'], // Nefeltari Vivi, a 1000 counter
    life: ['ST01-015'], // Gum-Gum Jet Pistol
    don: { active: 0 },
  },
  showOpponentHand: true,
  hint: 'Whoever takes the last Life card may lose a crewmate to it. Choose who that should be.',
});

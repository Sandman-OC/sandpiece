import { defineLethalPuzzle } from '@sandpiece/mod-api';

export default defineLethalPuzzle({
  id: 'fresh-off-the-bench',
  title: 'Fresh off the bench',
  summary: 'Your opponent has no Life left, one blocker and one counter. Land a hit.',
  difficulty: 1,
  turn: { number: 5, youWentFirst: true },
  goal: 'win-this-turn',
  you: {
    leader: 'ST01-001', // Monkey.D.Luffy
    hand: ['ST01-012'], // Monkey.D.Luffy, with Rush
    life: 3,
    don: { active: 5 },
  },
  opponent: {
    leader: 'ST02-001', // Eustass"Captain"Kid
    characters: ['ST01-006'], // Tony Tony.Chopper, a blocker
    hand: ['ST01-009'], // Nefeltari Vivi, a 1000 counter
    life: 0,
    don: { active: 0 },
  },
  showOpponentHand: true,
  hint: 'A Character with Rush attacks the turn it comes out, and your Leader can still hand a rested DON!! to someone.',
});

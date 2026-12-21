// The simplest bot there is: any legal move, picked at random. Copy this file
// to start a bot of your own.
import { defineBot } from '@sandpiece/mod-api';

export default defineBot({
  id: 'random',
  name: 'Random',
  description: 'Plays any legal move, picked at random.',
  choose({ moves, random }) {
    return moves[Math.floor(random() * moves.length)]!;
  },
});

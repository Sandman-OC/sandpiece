// What passes between the arena page and the arena worker, which loads the
// mods and plays the games one at a time.
import type { ModProblem } from '../mods/loader.ts';
import type { ArenaGame, Entrant } from './arena.ts';

export interface ArenaRun {
  a: string;
  b: string;
  games: number;
  seed: string;
}

export type ToArenaWorker = { type: 'list' } | { type: 'run'; run: ArenaRun; id: number } | { type: 'stop' };

export type FromArenaWorker =
  | { type: 'list'; entrants: Entrant[]; decks: string[]; problems: ModProblem[] }
  | { type: 'game'; id: number; game: ArenaGame }
  | { type: 'done'; id: number }
  | { type: 'error'; id: number | null; message: string };

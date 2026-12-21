// What passes between the puzzles page and the puzzle worker. The worker
// loads the mods, holds the match and runs the solver; the page receives
// the puzzle list and snapshots of the player's own view.
import type { GameCommand } from '../engine/adapter.ts';
import type { ModProblem } from '../mods/loader.ts';
import type { DescribedStep } from './describe.ts';
import type { PuzzleSnapshot } from './host.ts';

export interface PuzzleEntry {
  key: string;
  modName: string;
  file: string;
  title: string;
  summary: string;
  difficulty: number;
  hint: string;
  showOpponentHand: boolean;
}

export type ToPuzzleWorker =
  | { type: 'list' }
  | { type: 'start'; key: string; pace: number }
  | { type: 'play'; command: GameCommand }
  | { type: 'answer' };

export type FromPuzzleWorker =
  | { type: 'list'; puzzles: PuzzleEntry[]; problems: ModProblem[] }
  | { type: 'snapshot'; key: string; snapshot: PuzzleSnapshot }
  | { type: 'answer'; key: string; steps: DescribedStep[] }
  | { type: 'error'; message: string };

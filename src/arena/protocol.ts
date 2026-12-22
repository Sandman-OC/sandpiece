// What passes between the arena page and the arena workers, which load the
// mods and play the games. In bots mode one worker plays a run's games one
// at a time; the deck roulette deals its run to every worker and hands each
// game to whichever worker is free.
import type { ModProblem } from '../mods/loader.ts';
import type { ArenaDeck, ArenaGame, Entrant } from './arena.ts';
import type { RouletteLevel } from './roulette.ts';

export interface ArenaRun {
  a: string;
  b: string;
  games: number;
  seed: string;
}

/** Where a deck the roulette may pick comes from. */
export type DeckGroup = 'gauntlet' | 'types' | 'field' | 'ready' | 'mods' | 'saved';

/** A deck the page offers for the roulette, without its cards. */
export interface DeckChoice {
  key: string;
  name: string;
  leader: string;
  group: DeckGroup;
}

export interface RouletteRun {
  level: RouletteLevel;
  games: number;
  seed: string;
  /** The picked decks' keys. */
  decks: string[];
  /** The deck builder's saved decks, which only the page can read. */
  saved: ArenaDeck[];
}

export type ToArenaWorker =
  | { type: 'list' }
  | { type: 'run'; run: ArenaRun; id: number }
  | { type: 'stop' }
  | { type: 'deal'; run: RouletteRun; id: number }
  | { type: 'play'; game: number; id: number };

export type FromArenaWorker =
  | { type: 'list'; entrants: Entrant[]; decks: string[]; choices: DeckChoice[]; problems: ModProblem[] }
  | { type: 'game'; id: number; game: ArenaGame }
  | { type: 'done'; id: number }
  | { type: 'error'; id: number | null; message: string };

// What the practice ladder's checks share: the learner's mod as loaded, and
// ways to play its bots. Every rung's work goes in mods/practice/.
import { askModBot, Forfeit, playArenaGame, tally, type ArenaGame, type ArenaSetup, type ArenaTally } from '../src/arena/arena.ts';
import { arenaDecks } from '../src/arena/decks.ts';
import type { EngineCommand } from '@tcg/op-engine';
import type { Match, Seat } from '../src/engine/adapter.ts';
import type { ModBot } from '../src/mods/api.ts';
import type { LoadedBot, LoadedPuzzle, ModSet } from '../src/mods/loader.ts';
import { loadNodeMods } from '../src/mods/node.ts';
import { PuzzleHost } from '../src/puzzles/host.ts';
import { PLAYER } from '../src/puzzles/position.ts';
import { runArena } from '../scripts/arena.ts';

export const PRACTICE_MOD = 'practice';

export interface CheckResult {
  passed: boolean;
  /** What the check found, one fact a line; the first says why it failed. */
  notes: string[];
}

export interface Rung {
  number: number;
  title: string;
  /** The folder under practice/ holding its TASK.md. */
  folder: string;
  check(ladder: Ladder): Promise<CheckResult>;
}

export const pass = (...notes: string[]): CheckResult => ({ passed: true, notes });
export const fail = (...notes: string[]): CheckResult => ({ passed: false, notes });

/** The mods under root, loaded once for every rung. */
export class Ladder {
  readonly root: string;
  readonly set: ModSet;
  /** Worker threads for the arena games a rung plays. */
  readonly workers: number;

  private constructor(root: string, set: ModSet, workers: number) {
    this.root = root;
    this.set = set;
    this.workers = workers;
  }

  static async load(root: string, workers: number): Promise<Ladder> {
    return new Ladder(root, await loadNodeMods(root), workers);
  }

  /** The problems in mods/practice/, which fail every rung until fixed. */
  problems(): string[] {
    return this.set.problems.filter((p) => p.file.startsWith(`mods/${PRACTICE_MOD}/`)).map((p) => `${p.file}: ${p.message}`);
  }

  puzzle(id: string): LoadedPuzzle | string {
    if (!this.set.mods.some((m) => m.id === PRACTICE_MOD)) return `There is no mods/${PRACTICE_MOD}/mod.json yet; rung 1 says how to make it.`;
    return this.set.puzzles.find((p) => p.key === `${PRACTICE_MOD}/${id}`) ?? `No puzzle with the id "${id}" in mods/${PRACTICE_MOD}/puzzles/.`;
  }

  bot(id: string): LoadedBot | string {
    if (!this.set.mods.some((m) => m.id === PRACTICE_MOD)) return `There is no mods/${PRACTICE_MOD}/mod.json yet; rung 1 says how to make it.`;
    return this.set.bots.find((b) => b.key === `${PRACTICE_MOD}/${id}`) ?? `No bot with the id "${id}" in mods/${PRACTICE_MOD}/bots/.`;
  }

  /** The starter mod's puzzles, which rung 5's bot must solve. */
  starterPuzzles(): LoadedPuzzle[] {
    return this.set.puzzles.filter((p) => p.mod.id === 'starter');
  }

  /** A seeded match between two bots, on worker threads; games come back in order. */
  async match(a: string, b: string, games: number, seed: string): Promise<{ games: ArenaGame[]; tally: ArenaTally }> {
    const played = await runArena({ a, b, games, seed, decks: 'ready', root: this.root }, this.workers);
    return { games: played, tally: tally(played) };
  }

  /** A seeded match played here, one game at a time, telling `observe` of every move. */
  watch(a: string, b: string, games: number, seed: string, observe: NonNullable<ArenaSetup['observe']>): { games: ArenaGame[]; tally: ArenaTally } {
    const decks = arenaDecks().filter((d) => d.key.startsWith('ready/'));
    const setup: ArenaSetup = { a, b, games, seed, decks, bots: this.set.bots, observe };
    const played = Array.from({ length: games }, (_, game) => playArenaGame(setup, game));
    return { games: played, tally: tally(played) };
  }
}

/** Plays a puzzle with a bot as the attacker, the solver answering for the opponent; true when the bot wins it. */
export function botSolves(bot: ModBot, puzzle: LoadedPuzzle): { solved: boolean; why: string | null } {
  const host = new PuzzleHost(puzzle.puzzle);
  for (let step = 0; host.status === 'playing' && step < 200; step++) {
    if (host.opponentToMove()) {
      host.stepOpponent();
      continue;
    }
    let command: EngineCommand;
    try {
      command = askModBot(bot, host.current, PLAYER, `practice:${puzzle.key}:${step}`);
    } catch (error) {
      if (error instanceof Forfeit) return { solved: false, why: error.message };
      throw error;
    }
    if (!host.play(command)) return { solved: false, why: 'chose a move the engine refused' };
  }
  return { solved: host.status === 'solved', why: null };
}

/** Whether the seat had an attack among its moves at this position. */
export function couldAttack(match: Match, seat: Seat, moves: { command: { type: string } }[]): boolean {
  return match.state.activeSeat === seat && moves.some((m) => m.command.type === 'declareAttack');
}

export const percent = (x: number) => `${Math.round(x * 100)}%`;

// A computer opponent: it asks its Web Workers for each move and checks the
// answer before handing back an engine command. With several workers, pro's
// guesses are split across them. (The board's game runs in a worker of its
// own and asks bot workers the page started through message ports.)
//
//   const bot = createBot('hard', { seed: 'game-1' });
//   const { command } = await bot.choose(match, 'north');
//   match = applyMove(match, command).match;
//   bot.dispose();
import type { Match, Seat } from '../engine/adapter.ts';
import { mergeReplies, splitRequest } from './decide.ts';
import { BotMemory, botRequest, checkDecision } from './host.ts';
import { BotPool, browserWorker, type BotWorker } from './pool.ts';
import type { BotBudget, BotLevel, BotStats } from './protocol.ts';
import type { EngineCommand } from '@tcg/op-engine';

export type { BotWorker } from './pool.ts';

export interface BotOptions {
  /** Each move's seed is this, the seat and the move number. */
  seed: string;
  /** Defaults to the level's budget in DEFAULT_BUDGETS. */
  budget?: BotBudget;
  /** Lets the bot see the other player's deck list, for matches played with open lists. */
  openDeckLists?: boolean;
  /** Workers to split pro's guesses across; 1 by default, which does not split. */
  workers?: number;
  createWorker?: () => BotWorker;
}

export interface Bot {
  readonly level: BotLevel;
  choose(match: Match, seat: Seat): Promise<{ command: EngineCommand; stats: BotStats }>;
  dispose(): void;
}

export function createBot(level: BotLevel, options: BotOptions): Bot {
  const createWorker = options.createWorker ?? (() => browserWorker() as BotWorker);
  const pool = new BotPool(Array.from({ length: Math.max(1, options.workers ?? 1) }, createWorker), level);
  let moveNumber = 0;
  const memory = new BotMemory();
  return {
    level,
    async choose(match, seat) {
      const request = botRequest(match, seat, level, `${options.seed}:${seat}:${moveNumber++}`, {
        ...(options.budget ? { budget: options.budget } : {}),
        ...(options.openDeckLists ? { openDeckLists: true } : {}),
        memory,
      });
      const parts = splitRequest(request, pool.size);
      const replies = await pool.ask(parts);
      const reply = parts.length === 1 ? replies[0]! : mergeReplies(replies);
      const checked = checkDecision(reply.decision, request.moves);
      if (!checked.ok) throw new Error(`The ${level} bot chose an illegal move, ${checked.reason}`);
      memory.record(match, checked.command, reply.plan);
      return { command: checked.command, stats: reply.stats };
    },
    dispose() {
      pool.dispose();
    },
  };
}

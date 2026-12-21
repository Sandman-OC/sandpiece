// A computer opponent for the board: it asks its Web Worker for each move and
// checks the answer before handing back an engine command.
//
//   const bot = createBot('hard', { seed: 'game-1' });
//   const { command } = await bot.choose(match, 'north');
//   match = applyMove(match, command).match;
//   bot.dispose();
import type { Match, Seat } from '../engine/adapter.ts';
import { BotMemory, botRequest, checkDecision } from './host.ts';
import type { BotBudget, BotLevel, BotStats } from './protocol.ts';
import type { WorkerReply, WorkerRequest } from './worker.ts';
import type { EngineCommand } from '@tcg/op-engine';

/** The part of a Web Worker a bot uses; tests stand in their own. */
export interface BotWorker {
  postMessage(message: WorkerRequest): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<WorkerReply>) => void): void;
  terminate(): void;
}

export interface BotOptions {
  /** Each move's seed is this, the seat and the move number. */
  seed: string;
  /** Defaults to the level's budget in DEFAULT_BUDGETS. */
  budget?: BotBudget;
  /** Lets the bot see the other player's deck list, for matches played with open lists. */
  openDeckLists?: boolean;
  createWorker?: () => BotWorker;
}

export interface Bot {
  readonly level: BotLevel;
  choose(match: Match, seat: Seat): Promise<{ command: EngineCommand; stats: BotStats }>;
  dispose(): void;
}

function browserWorker(): BotWorker {
  return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'sandpiece-bot' }) as BotWorker;
}

export function createBot(level: BotLevel, options: BotOptions): Bot {
  const worker = (options.createWorker ?? browserWorker)();
  const waiting = new Map<number, { resolve: (r: WorkerReply) => void }>();
  let nextId = 0;
  let moveNumber = 0;
  const memory = new BotMemory();
  worker.addEventListener('message', (event) => {
    const entry = waiting.get(event.data.id);
    waiting.delete(event.data.id);
    entry?.resolve(event.data);
  });
  return {
    level,
    async choose(match, seat) {
      const request = botRequest(match, seat, level, `${options.seed}:${seat}:${moveNumber++}`, {
        ...(options.budget ? { budget: options.budget } : {}),
        ...(options.openDeckLists ? { openDeckLists: true } : {}),
        memory,
      });
      const id = nextId++;
      const answer = await new Promise<WorkerReply>((resolve) => {
        waiting.set(id, { resolve });
        worker.postMessage({ id, request });
      });
      if ('error' in answer) throw new Error(`The ${level} bot failed: ${answer.error}`);
      const checked = checkDecision(answer.reply.decision, request.moves);
      if (!checked.ok) throw new Error(`The ${level} bot chose an illegal move, ${checked.reason}`);
      memory.record(match, checked.command, answer.reply.plan);
      return { command: checked.command, stats: answer.reply.stats };
    },
    dispose() {
      worker.terminate();
    },
  };
}

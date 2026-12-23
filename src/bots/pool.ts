// The Web Workers a page starts for its computer opponents, and how it asks
// them. Each worker knows only what each request carries: one seat's masked
// view and that seat's legal moves.
import { PRO_GUESSES, type BotReply, type BotRequest } from './protocol.ts';
import type { WorkerPort, WorkerReply, WorkerRequest } from './serve.ts';

type MoveReply = Extract<WorkerReply, { reply: BotReply } | { error: string }>;

/** The part of a Web Worker a bot uses; tests stand in their own. */
export interface BotWorker {
  postMessage(message: WorkerRequest): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<WorkerReply>) => void): void;
  terminate(): void;
}

export function browserWorker(): Worker {
  return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'sandpiece-bot' });
}

/** A bot worker reached through a message port, as the board's game worker reaches the page's. */
export function portWorker(port: MessagePort): BotWorker {
  return {
    postMessage: (message) => port.postMessage(message),
    addEventListener: (type, listener) => {
      port.addEventListener(type, listener);
      port.start();
    },
    terminate: () => port.close(),
  };
}

/**
 * Starts bot workers on the page for the board's game worker, one port to
 * each. The page starts them because Safari cannot start a worker inside a
 * worker (WebKit bug 322883); terminating them is the page's too, as the game
 * worker only closes its ports. A worker that fails to load or stops with an
 * error is reported through onError, as the game worker waiting on its port
 * would never hear of it.
 */
export function startBotWorkers(count: number, onError: (message: string) => void): { ports: MessagePort[]; terminate(): void } {
  const workers = Array.from({ length: count }, browserWorker);
  const ports = workers.map((worker) => {
    worker.addEventListener('error', (event) => onError(event.message || 'A bot worker failed to load or stopped with an error.'));
    const channel = new MessageChannel();
    worker.postMessage({ port: channel.port1 } satisfies WorkerPort, [channel.port1]);
    return channel.port2;
  });
  return { ports, terminate: () => workers.forEach((w) => w.terminate()) };
}

/**
 * How many workers the page starts for pro: one per processor the device
 * reports, less one for the page itself, and no more than pro has guesses.
 */
export function botWorkerCount(processors: number): number {
  return Math.max(1, Math.min(PRO_GUESSES, Math.floor(processors) - 1));
}

/**
 * The bot workers one computer asks, for pro's search split by guess
 * (splitRequest in decide.ts) or for whole requests one at a time.
 */
export class BotPool {
  private readonly workers: readonly BotWorker[];
  private readonly waiting = new Map<number, (reply: MoveReply) => void>();
  private nextId = 0;
  private readonly level: string;

  constructor(workers: readonly BotWorker[], level = 'computer') {
    if (workers.length === 0) throw new Error('A bot pool needs a worker.');
    this.level = level;
    this.workers = workers;
    for (const worker of workers) {
      worker.addEventListener('message', (event) => {
        // A suggestion's replies share the worker, and are SuggestAsker's.
        if (!('reply' in event.data || 'error' in event.data)) return;
        const resolve = this.waiting.get(event.data.id);
        this.waiting.delete(event.data.id);
        resolve?.(event.data);
      });
    }
  }

  get size(): number {
    return this.workers.length;
  }

  /** Each request's reply, request k asked of worker k. */
  async ask(requests: readonly BotRequest[]): Promise<BotReply[]> {
    if (requests.length > this.workers.length) throw new Error(`${requests.length} requests for ${this.workers.length} bot workers.`);
    const answers = await Promise.all(requests.map((request, k) => this.post(this.workers[k]!, request)));
    return answers.map((answer) => {
      if ('error' in answer) throw new Error(`The ${this.level} bot failed: ${answer.error}`);
      return answer.reply;
    });
  }

  private post(worker: BotWorker, request: BotRequest): Promise<MoveReply> {
    const id = this.nextId++;
    return new Promise<MoveReply>((resolve) => {
      this.waiting.set(id, resolve);
      worker.postMessage({ id, request });
    });
  }

  /** Stops the workers and ends every ask still waiting on them with an error. */
  dispose(): void {
    for (const worker of this.workers) worker.terminate();
    const waiting = [...this.waiting.entries()];
    this.waiting.clear();
    for (const [id, resolve] of waiting) resolve({ id, error: 'its workers were stopped' });
  }
}



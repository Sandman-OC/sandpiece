// What a bot worker does with each message (worker.ts binds it to the
// worker): a move request, or a replay review's weighing of one decision, is
// answered at once, in one go. A suggestion runs a
// slice at a time, reading the worker's messages between slices, so a cancel,
// a newer suggestion or a move request stops it; a stopped suggestion sends
// nothing more. While it runs it sends what it has found so far every
// SUGGEST_UPDATE_MS.
import { decide } from './decide.ts';
import type { BotReply, BotRequest } from './protocol.ts';
import { weighMoves, type WeighedMoves } from './search.ts';
import { startSuggest, type SuggestPart } from './suggest.ts';
import { savedField } from './field.ts';

export type WorkerRequest =
  | { id: number; request: BotRequest }
  /** Suggested plays for the request's seat; the request is a pro request with no plan. */
  | { id: number; suggest: BotRequest }
  /** Hard's weighing of every move at the request's decision, for a replay review (weighMoves). */
  | { id: number; weigh: BotRequest }
  /** Stops the suggestion with this id, if it still runs. */
  | { cancel: number };
export type WorkerReply =
  | { id: number; reply: BotReply }
  | { id: number; error: string }
  /** What a suggestion has found so far; done on its last. */
  | { id: number; suggestion: SuggestPart; done: boolean }
  | { id: number; suggestError: string }
  | { id: number; weighed: WeighedMoves | null }
  | { id: number; weighError: string };
/** Hands the worker a port to take requests on, as well as its own messages. */
export interface WorkerPort {
  port: MessagePort;
}

// Long enough that the pauses cost little search, short enough that a move
// request waits little behind a suggestion it stops: this long, plus the
// search step under way when the slice ends, as the clock is read only
// between steps (one pass, or a recheck of a sure move in every guess).
const SLICE_MS = 100;
export const SUGGEST_UPDATE_MS = 1500;

function weigh({ id, weigh: request }: { id: number; weigh: BotRequest }): WorkerReply {
  try {
    if (!request.keep) throw new Error('A weighing was asked for with no move to keep.');
    const guide = { field: savedField(), ...(request.revealed ? { revealed: request.revealed } : {}) };
    return { id, weighed: weighMoves(request.view, request.moves, request.seed, request.budget, request.keep, guide) };
  } catch (error) {
    return { id, weighError: String((error as Error)?.stack ?? error) };
  }
}

function answer({ id, request }: { id: number; request: BotRequest }): WorkerReply {
  try {
    return { id, reply: decide(request) };
  } catch (error) {
    return { id, error: String((error as Error)?.stack ?? error) };
  }
}

/** One worker's requests; a worker runs one suggestion at a time. */
export class BotServer {
  private running: { id: number; stopped: boolean } | null = null;

  handle(message: WorkerRequest, post: (reply: WorkerReply) => void): void {
    if ('cancel' in message) {
      if (this.running?.id === message.cancel) this.stop();
    } else if ('suggest' in message) {
      void this.suggest(message.id, message.suggest, post);
    } else if ('weigh' in message) {
      this.stop();
      post(weigh(message));
    } else {
      this.stop();
      post(answer(message));
    }
  }

  private stop() {
    if (this.running) this.running.stopped = true;
    this.running = null;
  }

  private async suggest(id: number, request: BotRequest, post: (reply: WorkerReply) => void) {
    this.stop();
    const job = { id, stopped: false };
    this.running = job;
    try {
      const run = startSuggest(request);
      const steps = run.steps();
      let posted = performance.now();
      for (;;) {
        const end = performance.now() + SLICE_MS;
        let done = false;
        while (!done && performance.now() < end) done = !!steps.next().done;
        if (job.stopped) return;
        if (done) {
          post({ id, suggestion: run.part(), done: true });
          return;
        }
        if (performance.now() - posted >= SUGGEST_UPDATE_MS) {
          post({ id, suggestion: run.part(), done: false });
          posted = performance.now();
        }
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (job.stopped) return;
      }
    } catch (error) {
      if (!job.stopped) post({ id, suggestError: String((error as Error)?.stack ?? error) });
    } finally {
      if (this.running === job) this.running = null;
    }
  }
}

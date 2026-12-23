// The game's side of suggested plays: it asks the page's bot workers through
// the ports the game worker holds, and adds up what they found.
import { splitRequest } from './decide.ts';
import type { BotWorker } from './pool.ts';
import type { BotRequest } from './protocol.ts';
import { mergeSuggestions, type SuggestPart, type Suggestions } from './suggest.ts';

/**
 * Asks bot workers for suggested plays, a pro search for the asking seat
 * split by guess across them as pro's own is (splitRequest), and hears what
 * they found as they go. One suggestion at a time: a new ask or cancel stops
 * the one before, whose later replies are dropped.
 */
export class SuggestAsker {
  private readonly workers: readonly BotWorker[];
  private nextId = 0;
  private current: { id: number; moves: BotRequest['moves']; parts: (SuggestPart | null)[]; done: boolean[]; heard: (s: Suggestions, done: boolean) => void; failed: (message: string) => void } | null = null;

  constructor(workers: readonly BotWorker[]) {
    if (workers.length === 0) throw new Error('Suggestions need a bot worker.');
    this.workers = workers;
    workers.forEach((worker, k) =>
      worker.addEventListener('message', (event) => {
        const data = event.data;
        const now = this.current;
        if (!now || data.id !== now.id || k >= now.parts.length) return;
        if ('suggestError' in data) {
          this.cancel();
          now.failed(data.suggestError);
          return;
        }
        if (!('suggestion' in data)) return;
        now.parts[k] = data.suggestion;
        now.done[k] = data.done;
        const parts = now.parts.flatMap((p) => (p ? [p] : []));
        const done = now.done.every(Boolean);
        if (done) this.current = null;
        now.heard(mergeSuggestions(parts, now.moves), done);
      }),
    );
  }

  /** Asks for the request's seat's plays; heard hears every update, done on the last. */
  ask(request: BotRequest, heard: (s: Suggestions, done: boolean) => void, failed: (message: string) => void): void {
    this.cancel();
    const parts = splitRequest({ ...request, level: 'pro' }, this.workers.length);
    const id = this.nextId++;
    this.current = { id, moves: request.moves, parts: parts.map(() => null), done: parts.map(() => false), heard, failed };
    parts.forEach((part, k) => this.workers[k]!.postMessage({ id, suggest: part }));
  }

  /** Stops the suggestion being searched, if one is. */
  cancel(): void {
    const now = this.current;
    if (!now) return;
    this.current = null;
    now.parts.forEach((_, k) => this.workers[k]!.postMessage({ cancel: now.id }));
  }
}

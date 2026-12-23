/// <reference lib="webworker" />
// Runs a replay's review off the page (review.ts): it plays the game again to
// find the player's decisions, then asks the page's bot workers, through the
// ports the page hands it, to weigh each one. A quick review gives each free
// worker a decision of its own; a deep one splits each decision's search by
// guess across every worker, one decision at a time. After every decision it
// sends the review so far, which the page saves with the replay; the page
// stops a review by ending this worker and the bot workers.
import { splitRequest } from '../bots/decide.ts';
import { portWorker, type BotWorker } from '../bots/pool.ts';
import type { WorkerReply } from '../bots/serve.ts';
import type { BotBudget } from '../bots/protocol.ts';
import type { SuggestPart } from '../bots/suggest.ts';
import type { GameRecord } from './record.ts';
import {
  judgeTree,
  judgeWeighed,
  newReview,
  reviewPoints,
  REVIEW_BUDGETS,
  reviewRequest,
  withMove,
  type Review,
  type ReviewDepth,
  type ReviewPoint,
} from './review.ts';

declare const self: DedicatedWorkerGlobalScope;

export type ToReviewWorker = {
  type: 'start';
  record: GameRecord;
  depth: ReviewDepth;
  /** The bot workers to weigh decisions on, at least one. */
  botPorts: MessagePort[];
  /** A step budget for each decision in place of the depth's own, with no time limit, so a run gives the same marks on any computer. */
  steps?: number;
};
export type FromReviewWorker = { type: 'progress'; review: Review } | { type: 'error'; message: string };

const post = (message: FromReviewWorker) => self.postMessage(message);

self.onmessage = (event: MessageEvent<ToReviewWorker>) => {
  const { record, depth, botPorts, steps } = event.data;
  const budget = steps === undefined ? REVIEW_BUDGETS[depth] : { ms: Infinity, steps };
  try {
    const workers = botPorts.map(portWorker);
    const points = reviewPoints(record);
    // A review of the same depth goes on from where it stopped; another depth starts again.
    const kept = record.review?.depth === depth ? record.review : null;
    let review: Review = kept ? { ...kept, total: points.length } : newReview(depth, points.length);
    const todo = points.filter((p) => !review.moves.some((m) => m.move === p.move));
    post({ type: 'progress', review });
    const done = (next: Review) => {
      review = next;
      post({ type: 'progress', review });
    };
    const failed = (message: string) => post({ type: 'error', message });
    if (depth === 'quick') quick(workers, todo, budget, (p, m) => done(withMove(review, judgeWeighed(p, m))), failed);
    else void deep(workers, todo, budget, (p, parts) => done(withMove(review, judgeTree(p, parts))), failed);
  } catch (error) {
    post({ type: 'error', message: String((error as Error)?.message ?? error) });
  }
};

/** Each worker weighs one decision at a time, taking the next as it finishes. */
function quick(
  workers: readonly BotWorker[],
  todo: readonly ReviewPoint[],
  budget: BotBudget,
  judged: (point: ReviewPoint, weighed: Extract<WorkerReply, { weighed: unknown }>['weighed']) => void,
  failed: (message: string) => void,
) {
  let next = 0;
  let stopped = false;
  const give = (worker: BotWorker) => {
    if (stopped || next >= todo.length) return;
    const id = next++;
    worker.postMessage({ id, weigh: reviewRequest(todo[id]!, 'quick', budget) });
  };
  for (const worker of workers) {
    worker.addEventListener('message', (event) => {
      const data = event.data;
      if (stopped) return;
      if ('weighError' in data) {
        stopped = true;
        failed(data.weighError);
        return;
      }
      if (!('weighed' in data)) return;
      judged(todo[data.id]!, data.weighed);
      give(worker);
    });
    give(worker);
  }
}

/** Each decision's search split across every worker, a decision at a time. */
async function deep(
  workers: readonly BotWorker[],
  todo: readonly ReviewPoint[],
  budget: BotBudget,
  judged: (point: ReviewPoint, parts: SuggestPart[]) => void,
  failed: (message: string) => void,
) {
  let waiting: { id: number; parts: (SuggestPart | null)[]; resolve: () => void; reject: (message: string) => void } | null = null;
  workers.forEach((worker, k) =>
    worker.addEventListener('message', (event) => {
      const data = event.data;
      const now = waiting;
      if (!now || data.id !== now.id || k >= now.parts.length) return;
      if ('suggestError' in data) now.reject(data.suggestError);
      else if ('suggestion' in data && data.done) {
        now.parts[k] = data.suggestion;
        if (now.parts.every(Boolean)) now.resolve();
      }
    }),
  );
  try {
    for (const [id, point] of todo.entries()) {
      const parts = splitRequest(reviewRequest(point, 'deep', budget), workers.length);
      const found: (SuggestPart | null)[] = parts.map(() => null);
      await new Promise<void>((resolve, reject) => {
        waiting = { id, parts: found, resolve, reject };
        parts.forEach((part, k) => workers[k]!.postMessage({ id, suggest: part }));
      });
      judged(point, found as SuggestPart[]);
    }
  } catch (message) {
    failed(String(message));
  }
}

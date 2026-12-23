// The page's side of a replay review: it starts the bot workers and the
// review's worker (review-worker.ts), saves the review with the replay after
// every decision, and ends both workers when the review is done or stopped.
import { useEffect, useRef, useState } from 'react';
import { botWorkerCount, startBotWorkers } from '../bots/pool.ts';
import { RECORD_FORMAT, type GameRecord } from './record.ts';
import { reviewDone, type Review, type ReviewDepth } from './review.ts';
import type { FromReviewWorker, ToReviewWorker } from './review-worker.ts';
import { saveReplay } from './storage.ts';

/** ?reviewsteps=<n> in the address gives each decision that step budget with no time limit; the Playwright journey uses it. */
function stepsFromAddress(): number | undefined {
  const value = Number(new URLSearchParams(location.search).get('reviewsteps') ?? NaN);
  return Number.isInteger(value) && value > 0 ? value : undefined;
}

export interface ReviewState {
  review: Review | null;
  running: boolean;
  error: string | null;
  start(depth: ReviewDepth): void;
  stop(): void;
}

export function useReview(record: GameRecord): ReviewState {
  const [review, setReview] = useState<Review | null>(record.review ?? null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kept = useRef<GameRecord>(record);
  const workers = useRef<{ terminate(): void } | null>(null);

  const stop = () => {
    workers.current?.terminate();
    workers.current = null;
    setRunning(false);
  };
  useEffect(() => stop, []);

  const start = (depth: ReviewDepth) => {
    stop();
    setError(null);
    const bots = startBotWorkers(botWorkerCount(navigator.hardwareConcurrency || 1), (message) => {
      if (workers.current !== handle) return;
      setError(message);
      stop();
    });
    const worker = new Worker(new URL('./review-worker.ts', import.meta.url), { type: 'module', name: 'sandpiece-review' });
    const handle = {
      terminate() {
        worker.terminate();
        bots.terminate();
      },
    };
    workers.current = handle;
    worker.onmessage = (event: MessageEvent<FromReviewWorker>) => {
      if (workers.current !== handle) return;
      const message = event.data;
      if (message.type === 'error') {
        setError(message.message);
        stop();
        return;
      }
      kept.current = { ...kept.current, format: RECORD_FORMAT, review: message.review };
      setReview(message.review);
      try {
        saveReplay(kept.current);
      } catch {
        // A replay the browser cannot keep is still reviewed on the page.
      }
      if (reviewDone(message.review)) stop();
    };
    worker.onerror = (event) => {
      if (workers.current !== handle) return;
      setError(event.message || 'The review stopped with an error.');
      stop();
    };
    setRunning(true);
    const steps = stepsFromAddress();
    worker.postMessage({ type: 'start', record: kept.current, depth, botPorts: bots.ports, ...(steps ? { steps } : {}) } satisfies ToReviewWorker, bots.ports);
  };

  return { review, running, error, start, stop };
}

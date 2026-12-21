/// <reference lib="webworker" />
// Rebuilds a replay off the page: a long game takes a second or two of engine
// work, which would otherwise freeze the board while it opens.
import { rebuild, type ReplayStep } from './rebuild.ts';
import type { GameRecord } from './record.ts';

declare const self: DedicatedWorkerGlobalScope;

export type ToReplayWorker = { type: 'open'; record: GameRecord };
export type FromReplayWorker =
  | { type: 'ready'; id: string; steps: ReplayStep[]; stopped: string | null }
  | { type: 'error'; id: string; message: string };

self.onmessage = (event: MessageEvent<ToReplayWorker>) => {
  const { record } = event.data;
  let message: FromReplayWorker;
  try {
    const { steps, stopped } = rebuild(record);
    message = { type: 'ready', id: record.id, steps, stopped };
  } catch (error) {
    message = { type: 'error', id: record.id, message: String((error as Error)?.message ?? error) };
  }
  self.postMessage(message);
};

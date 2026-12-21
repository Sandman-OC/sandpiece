// A bot's Web Worker. It knows only what each request carries: one seat's
// masked view and that seat's legal moves.
import { decide } from './decide.ts';
import type { BotReply, BotRequest } from './protocol.ts';

export interface WorkerRequest {
  id: number;
  request: BotRequest;
}
export type WorkerReply = { id: number; reply: BotReply } | { id: number; error: string };

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { id, request } = event.data;
  let message: WorkerReply;
  try {
    message = { id, reply: decide(request) };
  } catch (error) {
    message = { id, error: String((error as Error)?.stack ?? error) };
  }
  self.postMessage(message);
};

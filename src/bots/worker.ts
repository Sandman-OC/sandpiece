// A bot's Web Worker. It knows only what each request carries: one seat's
// masked view and that seat's legal moves. Requests come from the page, or
// through a message port the page handed it and the board's game worker,
// which asks pro's split searches this way.
import { decide } from './decide.ts';
import type { BotReply, BotRequest } from './protocol.ts';

export interface WorkerRequest {
  id: number;
  request: BotRequest;
}
export type WorkerReply = { id: number; reply: BotReply } | { id: number; error: string };
/** Hands the worker a port to take requests on, as well as its own messages. */
export interface WorkerPort {
  port: MessagePort;
}

function answer({ id, request }: WorkerRequest): WorkerReply {
  try {
    return { id, reply: decide(request) };
  } catch (error) {
    return { id, error: String((error as Error)?.stack ?? error) };
  }
}

self.onmessage = (event: MessageEvent<WorkerRequest | WorkerPort>) => {
  const message = event.data;
  if ('port' in message) {
    const { port } = message;
    port.onmessage = (e: MessageEvent<WorkerRequest>) => port.postMessage(answer(e.data));
    return;
  }
  self.postMessage(answer(message));
};

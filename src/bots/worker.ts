// A bot's Web Worker. It knows only what each request carries: one seat's
// masked view and that seat's legal moves. Requests come from the page, or
// through a message port the page handed it and the board's game worker,
// which asks pro's split searches and the player's suggestions this way.
import { BotServer, type WorkerPort, type WorkerRequest } from './serve.ts';

export type { WorkerPort, WorkerReply, WorkerRequest } from './serve.ts';

const server = new BotServer();

self.onmessage = (event: MessageEvent<WorkerRequest | WorkerPort>) => {
  const message = event.data;
  if ('port' in message) {
    const { port } = message;
    port.onmessage = (e: MessageEvent<WorkerRequest>) => server.handle(e.data, (reply) => port.postMessage(reply));
    return;
  }
  server.handle(message, (reply) => self.postMessage(reply));
};

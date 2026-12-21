/// <reference lib="webworker" />
// The game runs here, off the page. The page sends settings and the player's
// commands; it receives only snapshots of the player's own view.
import { GameHost } from './host.ts';
import type { FromWorker, ToWorker } from './protocol.ts';

declare const self: DedicatedWorkerGlobalScope;

let host: GameHost | null = null;
let pace = 0;
let timer: ReturnType<typeof setTimeout> | null = null;

function post(message: FromWorker) {
  self.postMessage(message);
}

function publish() {
  if (!host) return;
  post({ type: 'snapshot', snapshot: host.snapshot() });
  post({ type: 'record', record: host.record });
}

// The computer plays one move per tick, pace milliseconds apart, so the
// player can follow each one on the board and in the log.
function scheduleComputer() {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  const current = host;
  if (!current || !current.computerToMove()) return;
  timer = setTimeout(() => {
    timer = null;
    if (host !== current) return;
    try {
      current.stepComputer();
    } catch (error) {
      post({ type: 'error', message: String((error as Error)?.message ?? error) });
      return;
    }
    publish();
    scheduleComputer();
  }, pace);
}

self.onmessage = (event: MessageEvent<ToWorker>) => {
  const message = event.data;
  try {
    if (message.type === 'start') {
      pace = message.pace;
      host = new GameHost(message.settings);
    } else if (host) {
      host.play(message.command);
    }
  } catch (error) {
    post({ type: 'error', message: String((error as Error)?.message ?? error) });
    return;
  }
  publish();
  scheduleComputer();
};

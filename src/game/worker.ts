/// <reference lib="webworker" />
// The game runs here, off the page. The page sends settings and the player's
// commands; it receives only snapshots of the player's own view.
import { mergeReplies, splitRequest } from '../bots/decide.ts';
import { BotPool, portWorker } from '../bots/pool.ts';
import { GameHost } from './host.ts';
import type { FromWorker, ToWorker } from './protocol.ts';

declare const self: DedicatedWorkerGlobalScope;

let host: GameHost | null = null;
let pace = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
// The page's bot workers for this game's pro search, when it started two or more.
let bots: BotPool | null = null;
// The game whose computer move the bot workers are searching now.
let thinking: GameHost | null = null;

function post(message: FromWorker) {
  self.postMessage(message);
}

function publish() {
  if (!host) return;
  post({ type: 'snapshot', snapshot: host.snapshot() });
  post({ type: 'record', record: host.record });
}

function fail(error: unknown) {
  post({ type: 'error', message: String((error as Error)?.message ?? error) });
}

// The computer plays one move per tick, pace milliseconds apart, so the
// player can follow each one on the board and in the log.
function scheduleComputer() {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  const current = host;
  if (!current || current === thinking || !current.computerToMove()) return;
  timer = setTimeout(() => {
    timer = null;
    if (host !== current) return;
    if (bots && current.settings.level === 'pro') {
      void thinkOnBotWorkers(current, bots);
      return;
    }
    try {
      current.stepComputer();
    } catch (error) {
      fail(error);
      return;
    }
    publish();
    scheduleComputer();
  }, pace);
}

// Asks the page's bot workers for pro's move, its guesses split across them.
// A game restarted meanwhile drops the answer.
async function thinkOnBotWorkers(current: GameHost, pool: BotPool) {
  thinking = current;
  try {
    const request = current.computerRequest();
    if (!request) return;
    const parts = splitRequest(request, pool.size);
    const replies = await pool.ask(parts);
    if (host !== current) return;
    current.answerComputer(request, parts.length === 1 ? replies[0]! : mergeReplies(replies));
  } catch (error) {
    if (host === current) fail(error);
    return;
  } finally {
    if (thinking === current) thinking = null;
  }
  publish();
  scheduleComputer();
}

self.onmessage = (event: MessageEvent<ToWorker>) => {
  const message = event.data;
  try {
    if (message.type === 'start') {
      pace = message.pace;
      bots?.dispose();
      bots = message.botPorts && message.botPorts.length > 1 ? new BotPool(message.botPorts.map(portWorker), 'pro') : null;
      host = new GameHost(message.settings);
    } else if (host) {
      host.play(message.command);
    }
  } catch (error) {
    fail(error);
    return;
  }
  publish();
  scheduleComputer();
};

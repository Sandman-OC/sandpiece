/// <reference lib="webworker" />
// The game runs here, off the page. The page sends settings and the player's
// commands; it receives only snapshots of the player's own view, and, with
// the Suggestions panel on, what the panel shows, built from the player's
// seat alone.
import { mergeReplies, splitRequest } from '../bots/decide.ts';
import { BotPool, portWorker } from '../bots/pool.ts';
import { SuggestAsker } from '../bots/suggest-asker.ts';
import type { Coach } from './coach.ts';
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
// The ports to the page's bot workers, which pro's search and the player's
// suggestions share: the computer asks only after the player has moved, which
// stops the suggestion.
let ports: MessagePort[] = [];
let asker: SuggestAsker | null = null;
let suggestions = false;
// Why the bot workers serving the panel stopped; asking them would wait forever.
let suggestFailed: string | null = null;

function post(message: FromWorker) {
  self.postMessage(message);
}

function publish() {
  if (!host) return;
  post({ type: 'snapshot', snapshot: host.snapshot() });
  post({ type: 'record', record: host.record });
  coach();
}

function fail(error: unknown) {
  post({ type: 'error', message: String((error as Error)?.message ?? error) });
}

// After every snapshot: stop the suggestion for the position before, send the
// panel's deck types, and ask for the player's plays when they have a choice.
function coach() {
  asker?.cancel();
  const current = host;
  if (!current || !suggestions) return;
  let types: Coach['types'] = null;
  let request;
  try {
    types = current.coachTypes();
    if (suggestFailed !== null) {
      post({ type: 'coach', coach: { types, plays: { status: 'failed', suggestions: null, error: suggestFailed } } });
      return;
    }
    request = asker ? current.suggestRequest() : null;
  } catch (error) {
    // The panel is optional: its fault shows in the panel, and the game plays on.
    post({ type: 'coach', coach: { types, plays: { status: 'failed', suggestions: null, error: String((error as Error)?.message ?? error) } } });
    return;
  }
  if (!request || !asker) {
    post({ type: 'coach', coach: { types, plays: null } });
    return;
  }
  post({ type: 'coach', coach: { types, plays: { status: 'thinking', suggestions: null } } });
  asker.ask(
    request,
    (found, done) => {
      if (host !== current || !suggestions) return;
      post({ type: 'coach', coach: { types, plays: { status: done ? 'done' : 'thinking', suggestions: found } } });
      if (!current.record.suggested) {
        current.record.suggested = true;
        post({ type: 'record', record: current.record });
      }
    },
    (message) => {
      if (host !== current || !suggestions) return;
      post({ type: 'coach', coach: { types, plays: { status: 'failed', suggestions: null, error: message } } });
    },
  );
}

function usePorts(given: MessagePort[] | undefined) {
  if (!given?.length) return;
  suggestFailed = null;
  ports = given;
  asker = new SuggestAsker(ports.map(portWorker));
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
      asker?.cancel();
      asker = null;
      suggestFailed = null;
      // The page stops the last game's bot workers itself; their ports go with them.
      bots?.dispose();
      for (const port of ports) port.close();
      ports = [];
      usePorts(message.botPorts);
      bots = ports.length > 1 ? new BotPool(ports.map(portWorker), 'pro') : null;
      suggestions = !!message.settings.suggestions;
      host = new GameHost(message.settings);
    } else if (message.type === 'suggestions') {
      if (!asker) usePorts(message.botPorts);
      suggestions = message.on;
      if (!suggestions) {
        asker?.cancel();
        post({ type: 'coach', coach: null });
      } else coach();
      return;
    } else if (message.type === 'suggestionsFailed') {
      asker?.cancel();
      asker = null;
      for (const port of ports) port.close();
      ports = [];
      suggestFailed = message.message;
      coach();
      return;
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

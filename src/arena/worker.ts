/// <reference lib="webworker" />
// The arena's games run here, off the page, one at a time, each result sent
// as it finishes. A new run or a stop ends the one before after its current
// game.
import { siteMods } from '../mods/index.ts';
import { levelEntrants, modEntrants, playArenaGame, type ArenaSetup } from './arena.ts';
import { arenaDecks } from './decks.ts';
import type { FromArenaWorker, ToArenaWorker } from './protocol.ts';

declare const self: DedicatedWorkerGlobalScope;

let current = 0;

function post(message: FromArenaWorker) {
  self.postMessage(message);
}

// Yields to the message queue between games so a stop is heard.
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

self.onmessage = async (event: MessageEvent<ToArenaWorker>) => {
  const message = event.data;
  try {
    const set = await siteMods();
    const decks = arenaDecks(set.decks);
    if (message.type === 'list') {
      post({ type: 'list', entrants: [...levelEntrants(), ...modEntrants(set.bots)], decks: decks.map((d) => d.name), problems: set.problems });
      return;
    }
    if (message.type === 'stop') {
      current = 0;
      return;
    }
    const id = message.id;
    current = id;
    const setup: ArenaSetup = { ...message.run, decks, bots: set.bots };
    for (let game = 0; game < setup.games; game++) {
      await pause();
      if (current !== id) return;
      post({ type: 'game', id, game: playArenaGame(setup, game) });
    }
    post({ type: 'done', id });
  } catch (error) {
    post({ type: 'error', id: message.type === 'run' ? message.id : null, message: String((error as Error)?.message ?? error) });
  }
};

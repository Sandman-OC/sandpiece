/// <reference lib="webworker" />
// The arena's games run here, off the page. A bots run plays its games one
// at a time, each result sent as it finishes; a new run or a stop ends the
// one before after its current game. A roulette run is dealt once and then
// played a game at a time, as the page asks.
import { siteMods } from '../mods/index.ts';
import { levelEntrants, modEntrants, playArenaGame, type ArenaDeck, type ArenaSetup } from './arena.ts';
import { arenaDecks, fieldDecks, gauntletDecks, typeDecks } from './decks.ts';
import type { DeckChoice, DeckGroup, FromArenaWorker, RouletteRun, ToArenaWorker } from './protocol.ts';

declare const self: DedicatedWorkerGlobalScope;

let current = 0;

function post(message: FromArenaWorker) {
  self.postMessage(message);
}

// Yields to the message queue between games so a stop is heard.
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Every deck the roulette may pick but the saved ones, with its group; worked out once. */
let offered: Promise<{ deck: ArenaDeck; group: DeckGroup }[]> | null = null;
function offeredDecks() {
  offered ??= siteMods().then((set) => [
    ...gauntletDecks().map((deck) => ({ deck, group: 'gauntlet' as const })),
    ...typeDecks().map((deck) => ({ deck, group: 'types' as const })),
    ...fieldDecks().map((deck) => ({ deck, group: 'field' as const })),
    ...arenaDecks(set.decks).map((deck) => ({ deck, group: deck.key.startsWith('ready/') ? ('ready' as const) : ('mods' as const) })),
  ]);
  return offered;
}

async function rouletteSetup(run: RouletteRun): Promise<ArenaSetup> {
  const all = [...(await offeredDecks()).map((o) => o.deck), ...run.saved];
  const decks = [...new Set(run.decks)].map((key) => {
    const deck = all.find((d) => d.key === key);
    if (!deck) throw new Error(`There is no deck ${key}.`);
    return deck;
  });
  const bot = `level/${run.level}`;
  return { a: bot, b: bot, games: run.games, seed: run.seed, decks, bots: [], roulette: true };
}

/** The roulette run this worker was dealt last; a deal replaces it and a stop drops it. */
let dealt: { id: number; setup: Promise<ArenaSetup> } | null = null;

self.onmessage = async (event: MessageEvent<ToArenaWorker>) => {
  const message = event.data;
  const id = 'id' in message ? message.id : null;
  try {
    if (message.type === 'deal') {
      // Kept before any wait, so a play sent right after the deal finds it.
      dealt = { id: message.id, setup: rouletteSetup(message.run) };
      await dealt.setup;
      return;
    }
    if (message.type === 'play') {
      if (dealt?.id !== message.id) return;
      post({ type: 'game', id: message.id, game: playArenaGame(await dealt.setup, message.game) });
      return;
    }
    if (message.type === 'stop') {
      current = 0;
      dealt = null;
      return;
    }
    const set = await siteMods();
    const decks = arenaDecks(set.decks);
    if (message.type === 'list') {
      const choices: DeckChoice[] = (await offeredDecks()).map(({ deck, group }) => ({ key: deck.key, name: deck.name, leader: deck.deck.leader, group }));
      post({ type: 'list', entrants: [...levelEntrants(), ...modEntrants(set.bots)], decks: decks.map((d) => d.name), choices, problems: set.problems });
      return;
    }
    current = message.id;
    const setup: ArenaSetup = { ...message.run, decks, bots: set.bots };
    for (let game = 0; game < setup.games; game++) {
      await pause();
      if (current !== message.id) return;
      post({ type: 'game', id: message.id, game: playArenaGame(setup, game) });
    }
    post({ type: 'done', id: message.id });
  } catch (error) {
    post({ type: 'error', id, message: String((error as Error)?.message ?? error) });
  }
};

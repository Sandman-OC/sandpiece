// Measures how well Pro's guesses at the other player's hand foresee what
// they play, with the tournament field (src/bots/field.ts) and without it, on
// lists the field it guesses from has never seen.
//
//   npm run gate:field                       100 games
//   npm run gate:field -- --games 20 --workers 4
//
// The saved lists are split by event: every fifth event, newest first, is
// held out, and the games are dealt only from held-out lists of Leaders the
// rest still has lists for. Medium plays both seats. Each time a player
// plays a card from their hand, the other seat's view just before it is
// filled 12 times (Pro's guesses) both ways, and a guess counts as a hit
// when it put a copy of that card in the player's hand. The first way is
// today's Leader-colour guess; the second deals from the field of training
// lists and keeps what the seat's memory saw revealed.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { deckPair, wilson } from '../src/arena/arena.ts';
import { fieldDecks } from '../src/arena/decks.ts';
import { decide } from '../src/bots/decide.ts';
import { buildField } from '../src/bots/field.ts';
import { BotMemory, botRequest, checkDecision } from '../src/bots/host.ts';
import { fillHidden } from '../src/bots/sample.ts';
import { PRO_GUESSES } from '../src/bots/protocol.ts';
import {
  applyMove,
  createMatch,
  isFinished,
  judgePrompts,
  otherSeat,
  seatsToMove,
  settleJudgePrompts,
  type Match,
  type Seat,
} from '../src/engine/adapter.ts';
import { seatView } from '../src/engine/seat-view.ts';
import { fieldLists } from '../src/field/index.ts';
import type { FieldList } from '../src/field/types.ts';

const MAX_MOVES = 3000;
// A medium game here takes one to five minutes on a desktop.
const GAME_MINUTES = 20;

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

/** Training lists and held-out lists, split by event so no event is in both. */
export function splitField(lists: readonly FieldList[]): { train: FieldList[]; held: FieldList[] } {
  const events = [...new Set(lists.map((l) => l.event.id))];
  const heldEvents = new Set(events.filter((_, i) => i % 5 === 0));
  const train = lists.filter((l) => !heldEvents.has(l.event.id));
  const trained = new Set(train.map((l) => l.leader));
  const held = lists.filter((l) => heldEvents.has(l.event.id) && trained.has(l.leader));
  return { train, held };
}

interface GameTally {
  game: number;
  plays: number;
  guesses: number;
  colourHits: number;
  fieldHits: number;
  turns: number;
  /** Set when the game stopped at a position the engine offered no move in. */
  stopped: boolean;
}

function playGame(game: number, seedBase: string): GameTally {
  const { train, held } = splitField(fieldLists);
  const field = buildField(train);
  const [one, two] = deckPair(game, fieldDecks(held));
  const seed = `${seedBase}:${game}`;
  let match: Match = createMatch({ seed, players: { south: one.deck, north: two.deck } });
  const memory: Record<Seat, BotMemory> = { south: new BotMemory(), north: new BotMemory() };
  const tally: GameTally = { game, plays: 0, guesses: 0, colourHits: 0, fieldHits: 0, turns: 0, stopped: false };
  for (let moves = 0; !isFinished(match) && moves < MAX_MOVES; moves++) {
    if (judgePrompts(match).length > 0) {
      const settled = settleJudgePrompts(match);
      if (settled !== match) {
        match = settled;
        continue;
      }
    }
    const seat = seatsToMove(match)[0];
    if (!seat) break;
    const request = botRequest(match, seat, 'medium', `${seed}:${seat}:${moves}`, { memory: memory[seat] });
    // The plays counted so far still count; scripts/bot-games.ts reports
    // such positions as engine problems.
    if (request.moves.length === 0) {
      tally.stopped = true;
      break;
    }
    const checked = checkDecision(decide(request).decision, request.moves);
    if (!checked.ok) throw new Error(`game ${game}: ${checked.reason}`);
    const { command } = checked;
    if (command.type === 'playCard' && match.state.cards[command.instanceId]?.zone === 'hand') {
      const observer = otherSeat(seat);
      const played = match.state.cards[command.instanceId]!.cardId;
      const view = seatView(match, observer);
      const revealed = memory[observer].revealed(match, observer);
      const inHand = (state: ReturnType<typeof fillHidden>) =>
        state.players[seat].hand.some((id) => state.cards[id]!.cardId === played);
      for (let s = 0; s < PRO_GUESSES; s++) {
        const guessSeed = `${seed}:${moves}:${s}`;
        if (inHand(fillHidden(view, guessSeed))) tally.colourHits++;
        if (inHand(fillHidden(view, guessSeed, undefined, { field, revealed }))) tally.fieldHits++;
        tally.guesses++;
      }
      tally.plays++;
    }
    memory[seat].record(match, command);
    const result = applyMove(match, command);
    if (!result.accepted) throw new Error(`game ${game}: the engine refused ${JSON.stringify(command)}: ${result.reason}`);
    match = result.match;
  }
  tally.turns = match.state.turnNumber;
  return tally;
}

async function main(): Promise<number> {
  const games = Number(arg('games', '100'));
  const seedBase = arg('seed', 'sandpiece-field');
  const workers = Math.min(games, Number(arg('workers', String(Math.max(1, Math.min(14, cpus().length - 2))))));
  const { train, held } = splitField(fieldLists);
  console.log(
    `${fieldLists.length} saved lists: ${train.length} train the field, ${held.length} held out from ` +
      `${new Set(held.map((l) => l.event.id)).size} events deal the games (${new Set(held.map((l) => l.leader)).size} Leaders).`,
  );
  const results: GameTally[] = [];
  const timedOut: number[] = [];
  // Each game gets its own worker, so a game the engine never returns from
  // (as a play of Thatch once did) can be stopped without losing the rest.
  const playOne = (game: number) =>
    new Promise<void>((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { seedBase } });
      const timer = setTimeout(() => {
        timedOut.push(game);
        console.log(`  game ${game + 1}: stopped after ${GAME_MINUTES} minutes`);
        void worker.terminate().then(() => resolve());
      }, GAME_MINUTES * 60_000);
      worker.on('message', (m: GameTally | { error: string }) => {
        clearTimeout(timer);
        void worker.terminate();
        if ('error' in m) return reject(new Error(m.error));
        results.push(m);
        console.log(`  game ${m.game + 1}: ${m.plays} plays, colour ${m.colourHits}, field ${m.fieldHits} of ${m.guesses} guesses`);
        resolve();
      });
      worker.on('error', reject);
      worker.postMessage(game);
    });
  let next = 0;
  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (next < games) await playOne(next++);
    }),
  );
  const sum = (k: 'plays' | 'guesses' | 'colourHits' | 'fieldHits') => results.reduce((n, r) => n + r[k], 0);
  const guesses = sum('guesses');
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const line = (name: string, hits: number) => {
    const [lo, hi] = wilson(hits, guesses);
    return `${name}: ${hits} of ${guesses} guesses held the card played next, ${pct(hits / guesses)} (95% interval ${pct(lo)} to ${pct(hi)})`;
  };
  const stopped = results.filter((r) => r.stopped).length;
  console.log(`\n${results.length} games, ${sum('plays')} cards played from hand.`);
  if (stopped) console.log(`${stopped} game(s) stopped early at a position the engine offered no move in.`);
  if (timedOut.length) console.log(`Game(s) ${timedOut.map((g) => g + 1).join(', ')} did not finish in ${GAME_MINUTES} minutes and count no plays.`);
  console.log(line("Today's Leader-colour guess", sum('colourHits')));
  console.log(line('The tournament field', sum('fieldHits')));
  return sum('fieldHits') > sum('colourHits') ? 0 : 1;
}

if (!isMainThread && import.meta.main) {
  const { seedBase } = workerData as { seedBase: string };
  parentPort!.on('message', (game: number) => {
    try {
      parentPort!.postMessage(playGame(game, seedBase));
    } catch (error) {
      parentPort!.postMessage({ error: String((error as Error)?.stack ?? error) });
    }
  });
} else if (import.meta.main) {
  process.exitCode = await main();
}

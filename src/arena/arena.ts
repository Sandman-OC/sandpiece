// The bot arena: seeded games between any two bots, the built-in computer
// levels or a mod's bots, each asked for its moves exactly as the board asks
// the computer (its own seat's masked view and its legal moves), each answer
// checked before it reaches the engine.
//
// Games come in pairs: the same two decks and seed with the bots swapping
// seats, decks and the first turn, so neither gains from the deck, seat or
// turn order it was dealt. A bot whose answer is not a legal move, or whose
// code throws, loses that game, and the arena says why.
import { createRandomAPI } from '@tcg/engine-core';
import type { EngineCommand } from '@tcg/op-engine';
import { decide } from '../bots/decide.ts';
import { BotMemory, botRequest, checkDecision } from '../bots/host.ts';
import { BOT_LEVELS, DEFAULT_BUDGETS, type BotDecision, type BotLevel } from '../bots/protocol.ts';
import {
  applyMove,
  createMatch,
  isFinished,
  judgePrompts,
  legalMoves,
  otherSeat,
  playerView,
  seatsToMove,
  settleJudgePrompts,
  type DeckList,
  type Match,
  type Seat,
} from '../engine/adapter.ts';
import { seatView } from '../engine/seat-view.ts';
import { LEVELS } from '../game/computer.ts';
import { botContext, type BotAnswer, type ModBot } from '../mods/api.ts';
import type { LoadedBot } from '../mods/loader.ts';
import { roulettePair } from './roulette.ts';

/** A bot the arena can seat: a built-in level, or a mod's bot by its key. */
export interface Entrant {
  key: string;
  name: string;
  description: string;
  source: string;
}

export interface ArenaDeck {
  key: string;
  name: string;
  deck: DeckList;
}

/** One bot in one game: asked for each of its seat's moves in turn. */
interface Player {
  choose(match: Match, seat: Seat, seed: string): EngineCommand;
}

/** A bot's answer it may not give, or an error in its code: it loses the game. */
export class Forfeit extends Error {}

/**
 * Engine commands a searching level (hard, pro) may simulate for one move in
 * the arena. Counting commands rather than time plays the same games on any
 * computer; these are smaller than the board's budgets so a match of a few
 * dozen games ends in minutes.
 */
export const ARENA_STEPS: Record<BotLevel, number> = { easy: 0, medium: 0, hard: 120, pro: 300, 'pro-sampling': 300 };

// Levels the Arena seats that the board does not offer: pro as it was before
// its tree search, to measure pro against.
const ARENA_ONLY_LEVELS: readonly { id: BotLevel; name: string; description: string }[] = [
  {
    id: 'pro-sampling',
    name: 'Pro (sampling)',
    description: 'Pro before its tree search: tries up to 16 next moves and follows the best line it played out.',
  },
];

export function levelEntrants(): Entrant[] {
  return [...LEVELS, ...ARENA_ONLY_LEVELS].map((l) => ({ key: `level/${l.id}`, name: l.name, description: l.description, source: 'Built in' }));
}

export function modEntrants(bots: readonly LoadedBot[]): Entrant[] {
  return bots.map((b) => ({ key: b.key, name: b.bot.name, description: b.bot.description, source: b.mod.name }));
}

function levelPlayer(level: BotLevel, steps: number): Player {
  const memory = new BotMemory();
  return {
    choose(match, seat, seed) {
      const request = botRequest(match, seat, level, seed, { budget: { ms: Infinity, steps }, memory });
      const reply = decide(request);
      const checked = checkDecision(reply.decision, request.moves);
      if (!checked.ok) throw new Forfeit(`chose a move it may not make: ${checked.reason}`);
      memory.record(match, checked.command, reply.plan);
      return checked.command;
    },
  };
}

/** A mod bot's answer as the decision the board's computer would send. */
export function answerDecision(answer: BotAnswer): BotDecision {
  if (typeof answer === 'string') return { moveId: answer };
  if (answer && typeof answer === 'object' && 'id' in answer && typeof answer.id === 'string') return { moveId: answer.id };
  if (answer && typeof answer === 'object' && 'type' in answer && answer.type === 'resolvePrompt') return { command: answer };
  throw new Forfeit(`answered ${JSON.stringify(answer) ?? String(answer)}, which is neither a move, a move's id nor a pick of cards`);
}

/**
 * Asks a mod bot for its seat's move, as the board asks the computer: its
 * masked view and its legal moves. Throws a Forfeit when it answers with a
 * move it may not make or its code throws.
 */
export function askModBot(bot: ModBot, match: Match, seat: Seat, seed: string): EngineCommand {
  const view = seatView(match, seat);
  const moves = legalMoves(match, seat);
  const random = createRandomAPI(`${seed}:random`);
  let answer: BotAnswer;
  try {
    answer = bot.choose(botContext({ view, moves, board: () => playerView(match, seat), random: () => random.random(), seed }));
  } catch (error) {
    throw new Forfeit(`stopped with an error: ${(error as Error)?.message ?? String(error)}`);
  }
  const checked = checkDecision(answerDecision(answer), moves);
  if (!checked.ok) throw new Forfeit(`chose a move it may not make: ${checked.reason}`);
  return checked.command;
}

function modPlayer(bot: ModBot): Player {
  return { choose: (match, seat, seed) => askModBot(bot, match, seat, seed) };
}

export interface ArenaSetup {
  /** The two bots, by entrant key. */
  a: string;
  b: string;
  games: number;
  seed: string;
  decks: readonly ArenaDeck[];
  bots: readonly LoadedBot[];
  steps?: Record<BotLevel, number>;
  /**
   * Deals each game pair two different decks drawn from the seed
   * (roulettePair in roulette.ts) rather than walking every pairing in order.
   */
  roulette?: boolean;
  /** Told of every move a bot chose, before it is played; the practice checks watch bots with it. */
  observe?: (decision: { bot: string; seat: Seat; match: Match; command: EngineCommand }) => void;
}

export interface ArenaGame {
  game: number;
  /** The entrant key in each seat. */
  seats: Record<Seat, string>;
  decks: Record<Seat, string>;
  deckKeys: Record<Seat, string>;
  /** The seat that took the first turn. */
  first: Seat;
  /** The winning entrant's key; null for a draw or a game stopped at the move limit. */
  winner: string | null;
  winnerSeat: Seat | null;
  turns: number;
  /** Set when a bot lost by an answer it may not give or an error. */
  forfeit: { bot: string; reason: string } | null;
  ms: number;
}

export const MAX_GAME_MOVES = 3000;

function playerFor(key: string, setup: ArenaSetup): Player {
  if (key.startsWith('level/')) {
    const level = key.slice('level/'.length) as BotLevel;
    if (!BOT_LEVELS.includes(level)) throw new Error(`There is no built-in level ${level}.`);
    return levelPlayer(level, (setup.steps ?? ARENA_STEPS)[level] ?? DEFAULT_BUDGETS[level].steps);
  }
  const loaded = setup.bots.find((b) => b.key === key);
  if (!loaded) throw new Error(`There is no bot ${key}.`);
  return modPlayer(loaded.bot);
}

/** The decks of game pair `round`: two different decks from the list, walking every pairing. */
export function deckPair(round: number, decks: readonly ArenaDeck[]): [ArenaDeck, ArenaDeck] {
  const n = decks.length;
  if (n === 0) throw new Error('The arena needs at least one deck.');
  if (n === 1) return [decks[0]!, decks[0]!];
  const first = round % n;
  const step = 1 + (Math.floor(round / n) % (n - 1));
  return [decks[first]!, decks[(first + step) % n]!];
}

/** The seat bot a takes in game number `game`. */
export function aSeat(game: number): Seat {
  return game % 2 === 0 ? 'south' : 'north';
}

/** Plays game number `game` of a match; the same setup and number play the same game. */
export function playArenaGame(setup: ArenaSetup, game: number): ArenaGame {
  const started = performance.now();
  const round = Math.floor(game / 2);
  const [deckOne, deckTwo] = setup.roulette ? roulettePair(setup.seed, round, setup.decks) : deckPair(round, setup.decks);
  const seats: Record<Seat, string> = aSeat(game) === 'south' ? { south: setup.a, north: setup.b } : { south: setup.b, north: setup.a };
  // South always takes the first turn. Bots mode keeps the first deck in the
  // south for both games of a pair, so the bots, as they swap seats, swap the
  // decks and the first turn too: the second game is the first with the bots
  // exchanged. The roulette, one level in both seats, swaps the decks
  // instead, so each deck goes first once.
  const decks: Record<Seat, ArenaDeck> =
    setup.roulette && game % 2 === 1 ? { south: deckTwo, north: deckOne } : { south: deckOne, north: deckTwo };
  const seed = `${setup.seed}:${round}`;
  const players: Record<Seat, Player> = { south: playerFor(seats.south, setup), north: playerFor(seats.north, setup) };
  let match = createMatch({
    seed,
    firstPlayer: 'south',
    players: { south: decks.south.deck, north: decks.north.deck },
  });
  const first = match.state.config.firstPlayer;
  let forfeit: ArenaGame['forfeit'] = null;
  let winner: Seat | null = null;
  for (let moves = 0; !isFinished(match) && moves < MAX_GAME_MOVES; moves++) {
    if (judgePrompts(match).length > 0) {
      const settled = settleJudgePrompts(match);
      if (settled !== match) {
        match = settled;
        continue;
      }
    }
    const seat = seatsToMove(match)[0];
    if (!seat) break;
    let command: EngineCommand;
    try {
      command = players[seat].choose(match, seat, `${seed}:${seat}:${moves}`);
      setup.observe?.({ bot: seats[seat], seat, match, command });
    } catch (error) {
      if (!(error instanceof Forfeit)) throw error;
      forfeit = { bot: seats[seat], reason: error.message };
      winner = otherSeat(seat);
      break;
    }
    const result = applyMove(match, command);
    if (!result.accepted) {
      forfeit = { bot: seats[seat], reason: `chose a move the engine refused: ${result.reason}` };
      winner = otherSeat(seat);
      break;
    }
    match = result.match;
  }
  winner ??= match.state.winner;
  return {
    game,
    seats,
    decks: { south: decks.south.name, north: decks.north.name },
    deckKeys: { south: decks.south.key, north: decks.north.key },
    first,
    winner: winner ? seats[winner] : null,
    winnerSeat: winner,
    turns: match.state.turnNumber,
    forfeit,
    ms: Math.round(performance.now() - started),
  };
}

export interface ArenaTally {
  games: number;
  aWins: number;
  bWins: number;
  /** Draws and games stopped at the move limit. */
  undecided: number;
  /** A's share of the decided games, with its 95% Wilson interval. */
  rate: number;
  interval: [number, number];
  forfeits: NonNullable<ArenaGame['forfeit']>[];
}

/** Wins by seat as dealt, so a bot played against itself still has two sides. */
export function tally(games: readonly ArenaGame[]): ArenaTally {
  let aWins = 0;
  let bWins = 0;
  for (const g of games) {
    if (g.winnerSeat === null) continue;
    if (g.winnerSeat === aSeat(g.game)) aWins++;
    else bWins++;
  }
  const decided = aWins + bWins;
  return {
    games: games.length,
    aWins,
    bWins,
    undecided: games.length - decided,
    rate: decided === 0 ? 0 : aWins / decided,
    interval: wilson(aWins, decided),
    forfeits: games.map((g) => g.forfeit).filter((f) => f !== null),
  };
}

/** A 95% Wilson interval for a rate of wins out of n. */
export function wilson(wins: number, n: number): [number, number] {
  if (n === 0) return [0, 1];
  const z = 1.96;
  const p = wins / n;
  const centre = (p + (z * z) / (2 * n)) / (1 + (z * z) / n);
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n);
  return [centre - half, centre + half];
}

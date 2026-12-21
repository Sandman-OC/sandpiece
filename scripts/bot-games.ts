// Plays seeded games between the computer opponents, each move asked of the
// bot exactly as the board asks it (a masked seat view and the legal moves),
// and checks every answer before it reaches the engine.
//
//   npm run test:bots -- --a hard --b medium --games 200     hard against medium
//   npm run test:bots -- --a pro --b hard --games 100         pro against hard
//   npm run test:bots -- --mix --games 500 --steps 40         every pairing, legality
//
// Games come in pairs: the same Leaders, decks and seed with the levels
// swapping seats, so neither level gains from the Leader or seat it was
// dealt. The searching bots' budgets are counted in simulated engine
// commands, never time, so the same arguments play the same games on any
// computer: each level's default step count, or --steps for both hard and
// pro.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { appendFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import {
  applyMove,
  createMatch,
  isFinished,
  judgePrompts,
  seatsToMove,
  settleJudgePrompts,
  type Match,
  type Seat,
} from '../src/engine/adapter.ts';
import { buildDeck, leaders } from '../src/engine/decks.ts';
import { decide } from '../src/bots/decide.ts';
import { BotMemory, botRequest, checkDecision } from '../src/bots/host.ts';
import { BOT_LEVELS, DEFAULT_BUDGETS, type BotLevel } from '../src/bots/protocol.ts';
import { pairing } from './computer-games.ts';

export interface BotGameResult {
  game: number;
  south: { level: BotLevel; leader: string };
  north: { level: BotLevel; leader: string };
  finished: boolean;
  winner: Seat | null;
  winnerLevel: BotLevel | null;
  finishReason: string | null;
  turns: number;
  moves: number;
  illegalMoves: { seat: Seat; level: BotLevel; reason: string; turn: number }[];
  problems: string[];
  /** Longest single decision, in milliseconds. */
  slowestMoveMs: number;
  sureWins: number;
  ms: number;
}

export const MAX_MOVES = 3000;
// A turn longer than this is a bot repeating a move that changes nothing;
// the game stops there and the turn's last moves are reported.
export const MAX_TURN_MOVES = 150;

/** Every ordered pair of different levels, then each level against itself. */
const MIX: [BotLevel, BotLevel][] = [
  ...BOT_LEVELS.flatMap((a) => BOT_LEVELS.filter((b) => b !== a).map((b) => [a, b] as [BotLevel, BotLevel])),
  ...BOT_LEVELS.map((a) => [a, a] as [BotLevel, BotLevel]),
];

export function gameLevels(game: number, a: BotLevel, b: BotLevel, mix: boolean): Record<Seat, BotLevel> {
  const [first, second] = mix ? MIX[Math.floor(game / 2) % MIX.length]! : [a, b];
  return game % 2 === 0 ? { south: first, north: second } : { south: second, north: first };
}

export function playBotGame(
  game: number,
  options: { seedBase: string; a: BotLevel; b: BotLevel; mix: boolean; steps: Record<BotLevel, number> },
): BotGameResult {
  const started = performance.now();
  const ids = leaders().map((l) => l.id);
  const round = Math.floor(game / 2);
  const [southLeader, northLeader] = pairing(round, ids);
  const seed = `${options.seedBase}:${round}`;
  const levels = gameLevels(game, options.a, options.b, options.mix);
  let match: Match = createMatch({
    seed,
    players: { south: buildDeck(southLeader, seed), north: buildDeck(northLeader, seed) },
  });
  const illegalMoves: BotGameResult['illegalMoves'] = [];
  const problems: string[] = [];
  let moves = 0;
  let slowest = 0;
  let sureWins = 0;
  const memory: Record<Seat, BotMemory> = { south: new BotMemory(), north: new BotMemory() };
  let turnMoves: string[] = [];
  let turnOf = -1;
  try {
    while (!isFinished(match) && moves < MAX_MOVES) {
      if (judgePrompts(match).length > 0) {
        match = settleJudgePrompts(match);
        continue;
      }
      const seat = seatsToMove(match)[0];
      if (!seat) {
        problems.push(`no seat to move in phase ${match.state.phase}`);
        break;
      }
      // The request crosses a structured clone, as it does into a Web Worker.
      const request = structuredClone(
        botRequest(match, seat, levels[seat], `${seed}:${seat}:${moves}`, {
          budget: { ms: Infinity, steps: options.steps[levels[seat]] },
          memory: memory[seat],
        }),
      );
      if (request.moves.length === 0) {
        problems.push(`no legal move for ${seat} in phase ${match.state.phase}`);
        break;
      }
      const reply = decide(request);
      slowest = Math.max(slowest, reply.stats.ms);
      if (reply.stats.sureWin) sureWins++;
      const checked = checkDecision(reply.decision, request.moves);
      const turn = match.state.turnNumber;
      if (!checked.ok) {
        illegalMoves.push({ seat, level: levels[seat], reason: checked.reason, turn });
        break;
      }
      memory[seat].record(match, checked.command, reply.plan);
      const result = applyMove(match, checked.command);
      moves++;
      if (!result.accepted) {
        const prompt = match.state.promptQueue.find((p) => p.status === 'pending' && p.seat === seat);
        illegalMoves.push({
          seat,
          level: levels[seat],
          reason: `engine refused: ${result.reason} (${checked.move ? 'listed move' : 'pick'} ${JSON.stringify(checked.command)}${prompt ? ` at "${prompt.label}"` : ''})`,
          turn,
        });
        break;
      }
      if (turn !== turnOf) {
        turnOf = turn;
        turnMoves = [];
      }
      turnMoves.push(`${levels[seat]}: ${request.moves.find((m) => m.id === ('moveId' in reply.decision ? reply.decision.moveId : ''))?.label ?? 'a pick of cards'}`);
      if (turnMoves.length > MAX_TURN_MOVES) {
        problems.push(`turn ${turn} ran past ${MAX_TURN_MOVES} moves, ending: ${turnMoves.slice(-8).join(' | ')}`);
        break;
      }
      match = result.match;
    }
  } catch (error) {
    problems.push(String((error as Error)?.stack ?? error).slice(0, 600));
  }
  const state = match.state;
  return {
    game,
    south: { level: levels.south, leader: southLeader },
    north: { level: levels.north, leader: northLeader },
    finished: state.status === 'finished',
    winner: state.winner,
    winnerLevel: state.winner ? levels[state.winner] : null,
    finishReason: state.finishReason,
    turns: state.turnNumber,
    moves,
    illegalMoves,
    problems,
    slowestMoveMs: slowest,
    sureWins,
    ms: Math.round(performance.now() - started),
  };
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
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

async function main(): Promise<number> {
  const mix = process.argv.includes('--mix');
  const a = arg('a', 'hard') as BotLevel;
  const b = arg('b', 'medium') as BotLevel;
  for (const level of [a, b]) if (!BOT_LEVELS.includes(level)) throw new Error(`Unknown level ${level}`);
  const games = Number(arg('games', mix ? '500' : '200'));
  const workers = Math.min(Number(arg('workers', String(Math.max(1, Math.min(14, cpus().length - 2))))), games);
  const fixedSteps = arg('steps', '');
  const steps = Object.fromEntries(
    BOT_LEVELS.map((level) => [level, fixedSteps ? Number(fixedSteps) : DEFAULT_BUDGETS[level].steps]),
  ) as Record<BotLevel, number>;
  const seedBase = arg('seed', 'sandpiece-bots');
  const out = arg('out', '');
  const options = { seedBase, a, b, mix, steps };
  const results: BotGameResult[] = [];
  const started = Date.now();
  // --first continues an earlier run's seeded games where it stopped.
  const first = Number(arg('first', '0'));
  let next = first;
  await Promise.all(
    Array.from({ length: workers }, () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: options });
      return new Promise<void>((resolve, reject) => {
        const feed = () => {
          if (next >= first + games) {
            void worker.terminate().then(() => resolve());
            return;
          }
          worker.postMessage(next++);
        };
        worker.on('message', (r: BotGameResult) => {
          results.push(r);
          // Each game is kept as it finishes, so a run stopped early still
          // leaves every game it played.
          if (out) appendFileSync(`${out}.games.jsonl`, `${JSON.stringify(r)}
`);
          const won = results.filter((x) => x.winnerLevel === options.a).length;
          console.log(`${results.length}/${games} games played, ${options.a} won ${won}`);
          feed();
        });
        worker.on('error', reject);
        feed();
      });
    }),
  );
  results.sort((x, y) => x.game - y.game);
  const illegal = results.flatMap((r) => r.illegalMoves);
  const problems = results.flatMap((r) => r.problems.map((p) => `game ${r.game}: ${p}`));
  const unfinished = results.filter((r) => !r.finished);
  const winsOf = (level: BotLevel) =>
    results.filter((r) => r.winnerLevel === level && r.south.level !== r.north.level).length;
  const summary: Record<string, unknown> = {
    games: results.length,
    pairing: mix ? 'mix' : `${a} v ${b}`,
    steps: { hard: steps.hard, pro: steps.pro },
    finished: results.length - unfinished.length,
    illegalMoves: illegal.length,
    problems: problems.length,
    averageTurns: +(results.reduce((n, r) => n + r.turns, 0) / results.length).toFixed(1),
    slowestMoveMs: Math.max(...results.map((r) => r.slowestMoveMs)),
    sureWins: results.reduce((n, r) => n + r.sureWins, 0),
    seconds: Math.round((Date.now() - started) / 1000),
  };
  if (!mix && a !== b) {
    const wins = winsOf(a);
    const [low, high] = wilson(wins, results.length);
    Object.assign(summary, {
      [`${a}Wins`]: wins,
      [`${b}Wins`]: winsOf(b),
      [`${a}WinRate`]: +(wins / results.length).toFixed(3),
      [`${a}WinRate95`]: [+low.toFixed(3), +high.toFixed(3)],
    });
  }
  console.log(JSON.stringify(summary, null, 2));
  for (const m of illegal.slice(0, 20)) console.log(`illegal: ${JSON.stringify(m)}`);
  for (const p of problems.slice(0, 20)) console.log(p);
  if (out) writeFileSync(out, JSON.stringify({ summary, results }, null, 1));
  const strengthHolds = mix || a === b || winsOf(a) * 2 > results.length;
  return illegal.length === 0 && problems.length === 0 && unfinished.length === 0 && strengthHolds ? 0 : 1;
}

// Another script's worker threads import this one too; only a worker started
// on this file answers its messages.
if (!isMainThread && import.meta.main) {
  const options = workerData as Parameters<typeof playBotGame>[1];
  parentPort!.on('message', (game: number) => parentPort!.postMessage(playBotGame(game, options)));
} else if (import.meta.main) {
  process.exitCode = await main();
}

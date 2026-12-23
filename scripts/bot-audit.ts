// Counts five poor choices a computer player can make, over seeded games set
// up as the board sets them up: TCG Engines' six ready-made decks, the player
// seat played by the board's first computer (random, leaning toward attacks)
// and the computer seat by the level under audit. Only the computer seat's
// choices are counted.
//
//   npm run audit:bots -- --levels board,easy,medium,hard,pro --games 40 --workers 6 --out audit.json
//
// "board" is the board's first computer, which picked at random. Pro and hard games take minutes
// each; --games-for pro=12 plays fewer of a level's games.
import { cpus } from 'node:os';
import { appendFileSync, writeFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { createRandomAPI } from '@tcg/engine-core';
import {
  applyMove,
  createMatch,
  isFinished,
  judgePrompts,
  legalMoves,
  seatsToMove,
  settleJudgePrompts,
  type Match,
  type Move,
  type Seat,
} from '../src/engine/adapter.ts';
import { pickMove } from '../src/engine/playout.ts';
import { deckFor, READY_DECKS } from '../src/game/decks.ts';
import { decide } from '../src/bots/decide.ts';
import { BotMemory, botRequest, checkDecision } from '../src/bots/host.ts';
import { BOT_LEVELS, DEFAULT_BUDGETS, type BotLevel } from '../src/bots/protocol.ts';
import { battleHits, powers } from '../src/bots/sense.ts';

export type AuditLevel = BotLevel | 'board';

export interface Counts {
  attacks: number;
  attacksIntoStronger: number;
  counterChances: number;
  countersUsed: number;
  countersOnFailingAttacks: number;
  triggerChances: number;
  triggersSkipped: number;
  turnEnds: number;
  turnEndsWithPlayableCard: number;
  blockChances: number;
  blocksDeclined: number;
  blocksDeclinedOnHits: number;
}

export interface AuditGame {
  level: AuditLevel;
  seed: string;
  finished: boolean;
  computerWon: boolean;
  illegal: string | null;
  counts: Counts;
}

const PLAYER: Seat = 'south';
const COMPUTER: Seat = 'north';
const MAX_MOVES = 3000;

const zero = (): Counts => ({
  attacks: 0,
  attacksIntoStronger: 0,
  counterChances: 0,
  countersUsed: 0,
  countersOnFailingAttacks: 0,
  triggerChances: 0,
  triggersSkipped: 0,
  turnEnds: 0,
  turnEndsWithPlayableCard: 0,
  blockChances: 0,
  blocksDeclined: 0,
  blocksDeclinedOnHits: 0,
});

/** Adds one computer choice, made in this match from these moves, to the counts. */
export function countChoice(counts: Counts, match: Match, moves: readonly Move[], chosen: Move['command']): void {
  const state = match.state;
  const prompt = state.promptQueue.find((p) => p.status === 'pending' && p.seat === COMPUTER);
  const intent = prompt?.resolutionContext?.intent;
  const declined = chosen.type === 'resolvePrompt' && (chosen.selectedIds ?? []).every((id) => id === 'skip');
  if (intent === 'battleCounter') {
    counts.counterChances++;
    if (!declined) {
      counts.countersUsed++;
      if (battleHits(state) === false) counts.countersOnFailingAttacks++;
    }
  } else if (intent === 'battleBlocker') {
    counts.blockChances++;
    if (declined) {
      counts.blocksDeclined++;
      if (battleHits(state) === true) counts.blocksDeclinedOnHits++;
    }
  } else if (intent === 'lifeTrigger') {
    counts.triggerChances++;
    if (chosen.type === 'resolvePrompt' && chosen.optionId !== 'activate') counts.triggersSkipped++;
  } else if (chosen.type === 'declareAttack') {
    counts.attacks++;
    const power = powers(state);
    if ((power.get(chosen.attackerId) ?? 0) < (power.get(chosen.targetId) ?? 0)) counts.attacksIntoStronger++;
  } else if (chosen.type === 'endTurn' && !prompt) {
    counts.turnEnds++;
    if (moves.some((m) => m.command.type === 'playCard')) counts.turnEndsWithPlayableCard++;
  }
}

/** One game as the board sets it up: game i pairs ready deck i with ready deck i + 2. */
export function auditGame(level: AuditLevel, i: number, seedBase: string): AuditGame {
  const seed = `${seedBase}-${i}`;
  const counts = zero();
  const player = READY_DECKS[i % READY_DECKS.length]!;
  const computer = READY_DECKS[(i + 2) % READY_DECKS.length]!;
  let match: Match = createMatch({
    seed,
    firstPlayer: i % 2 === 0 ? PLAYER : COMPUTER,
    players: {
      [PLAYER]: deckFor({ kind: 'ready', id: player.id }, `${seed}:player`),
      [COMPUTER]: deckFor({ kind: 'ready', id: computer.id }, `${seed}:computer`),
    } as Record<Seat, ReturnType<typeof deckFor>>,
  });
  const playerRandom = createRandomAPI(`lab-player:${seed}`);
  const boardRandom = createRandomAPI(`computer:easy:${seed}`);
  const memory = new BotMemory();
  let illegal: string | null = null;
  for (let n = 0; n < MAX_MOVES && !isFinished(match); n++) {
    if (judgePrompts(match).length > 0) {
      match = settleJudgePrompts(match);
      continue;
    }
    // As on the board, the computer moves first when both seats may.
    const toMove = seatsToMove(match);
    const seat = toMove.includes(COMPUTER) ? COMPUTER : toMove[0];
    if (!seat) break;
    let command: Move['command'];
    if (seat === PLAYER) {
      command = pickMove(legalMoves(match, PLAYER), () => playerRandom.random()).command;
    } else {
      const moves = legalMoves(match, COMPUTER);
      if (level === 'board') {
        command = pickMove(moves, () => boardRandom.random()).command;
      } else {
        const request = structuredClone(
          botRequest(match, COMPUTER, level, `${seed}:${n}`, {
            budget: { ms: Infinity, steps: DEFAULT_BUDGETS[level].steps },
            memory,
          }),
        );
        const reply = decide(request);
        const checked = checkDecision(reply.decision, request.moves);
        if (!checked.ok) {
          illegal = checked.reason;
          break;
        }
        command = checked.command;
        memory.record(match, command, reply.plan);
      }
      countChoice(counts, match, moves, command);
    }
    const result = applyMove(match, command);
    if (!result.accepted) {
      illegal = `${seat}: ${result.reason}`;
      break;
    }
    match = result.match;
  }
  return {
    level,
    seed,
    finished: isFinished(match),
    computerWon: match.state.winner === COMPUTER,
    illegal,
    counts,
  };
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

async function main(): Promise<number> {
  const levels = arg('levels', ['board', ...BOT_LEVELS].join(',')).split(',') as AuditLevel[];
  for (const level of levels) {
    if (level !== 'board' && !BOT_LEVELS.includes(level)) throw new Error(`Unknown level ${level}`);
  }
  const games = Number(arg('games', '40'));
  const fewer = Object.fromEntries(
    arg('games-for', '')
      .split(',')
      .filter(Boolean)
      .map((pair) => pair.split('=') as [string, string])
      .map(([level, n]) => [level, Number(n)]),
  );
  const seedBase = arg('seed', 'rules');
  const out = arg('out', '');
  // The slowest levels go first so the workers finish together.
  const order: AuditLevel[] = ['pro', 'pro-sampling', 'hard', 'medium', 'easy', 'board'];
  const jobs = levels
    .sort((a, b) => order.indexOf(a) - order.indexOf(b))
    .flatMap((level) => Array.from({ length: fewer[level] ?? games }, (_, i) => ({ level, i })));
  const workers = Math.min(Number(arg('workers', String(Math.max(1, Math.min(6, cpus().length - 2))))), jobs.length);
  const results: AuditGame[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: workers }, () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { seedBase } });
      return new Promise<void>((resolve, reject) => {
        const feed = () => {
          if (next >= jobs.length) {
            void worker.terminate().then(() => resolve());
            return;
          }
          worker.postMessage(jobs[next++]);
        };
        worker.on('message', (game: AuditGame) => {
          results.push(game);
          if (out) appendFileSync(`${out}.games.jsonl`, `${JSON.stringify(game)}\n`);
          console.log(`${results.length}/${jobs.length} games audited (${game.level} ${game.seed})`);
          feed();
        });
        worker.on('error', reject);
        feed();
      });
    }),
  );
  const summary = Object.fromEntries(
    levels.map((level) => {
      const mine = results.filter((g) => g.level === level);
      const counts = zero();
      for (const g of mine) for (const key of Object.keys(counts) as (keyof Counts)[]) counts[key] += g.counts[key];
      return [
        level,
        {
          games: mine.length,
          finished: mine.filter((g) => g.finished).length,
          computerWins: mine.filter((g) => g.computerWon).length,
          illegal: mine.filter((g) => g.illegal).map((g) => `${g.seed}: ${g.illegal}`),
          ...counts,
        },
      ];
    }),
  );
  console.log(JSON.stringify(summary, null, 2));
  if (out) writeFileSync(out, JSON.stringify({ summary, results }, null, 1));
  return Object.values(summary).every((s) => s.illegal.length === 0) ? 0 : 1;
}

// Only a worker started on this file answers its messages.
if (!isMainThread && import.meta.main) {
  const { seedBase } = workerData as { seedBase: string };
  parentPort!.on('message', ({ level, i }: { level: AuditLevel; i: number }) =>
    parentPort!.postMessage(auditGame(level, i, seedBase)),
  );
} else if (import.meta.main) {
  process.exitCode = await main();
}

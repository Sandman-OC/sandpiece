// Tunes Pro's position score (src/bots/evaluate.ts) from self-play, and
// gates the result against the score every other level reads.
//
//   npm run tune:score -- --games 2000 --out tune.json    fit the weights
//   npm run tune:score -- --gate --games 400              PRO_WEIGHTS against HARD_WEIGHTS
//
// Fitting plays Medium against Medium, the engine's balanced style, on the
// tournament gauntlet's decks and on random decks in turn, and keeps every
// position where a turn begins with the game's result for the seat to move.
// It then fits the weights so the score predicts that result, as chess
// engines tune their evaluation from game positions ("Texel tuning"): the
// chance of a win a score stands for is the value Pro's search gives it
// (tree.ts, 0.5 + 0.5 tanh(score / VALUE_SCALE)), and the fit minimises the
// log loss of those chances by gradient descent from HARD_WEIGHTS, with a
// small pull back toward them so a weight the games barely inform stays put.
// Pro's search scores a line where the balanced style has played it on to
// the start of Pro's next turn, so these are the positions it scores and
// that style is the play that follows them. Every fifth game is held out to
// measure the fit. The tuned weights are written to --out and the console,
// to be copied into PRO_WEIGHTS.
//
// The gate plays pro against pro at Hard's step budget (400 simulated
// commands a move, --steps), every guess in one tree (--split 1), on the
// gauntlet's decks in game pairs: the same decks and seed with the two
// entrants swapping seats, decks and the first turn (scripts/bot-games.ts).
// One reads PRO_WEIGHTS, or --weights <file> from a fit, the other
// HARD_WEIGHTS; the gate passes when the tuned weights win 55% of --games or
// more, and stops starting pairs once the verdict is settled.
//
// These are long runs, so they ask for the computer's lowest process priority.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { constants, cpus, setPriority } from 'node:os';
import { features, HARD_WEIGHTS, PRO_WEIGHTS, scoreFeatures, type ScoreWeights, type SideFeatures } from '../src/bots/evaluate.ts';
import { BOT_LEVELS, type BotLevel } from '../src/bots/protocol.ts';
import { VALUE_SCALE } from '../src/bots/tree.ts';
import { wilson } from '../src/arena/arena.ts';
import type { Seat } from '../src/engine/adapter.ts';
import { playBotGame, type BotGameResult } from './bot-games.ts';

/** The gate: the tuned weights' share of the games against HARD_WEIGHTS. */
export const GATE_SHARE = 0.55;

// Each weight's unit, in toUnits' order, in which the fit takes its steps and
// pulls toward HARD_WEIGHTS: about the smallest change that could alter a
// choice, so one step size serves every weight.
const LIFE_UNITS = [600, 500, 400, 350, 300, 250];
const UNIT = {
  extraLife: 250,
  handCard: 150,
  counter: 200,
  characterBase: 250,
  characterCost: 80,
  characterPower: 0.06,
  rested: 120,
  blocker: 200,
  activeDon: 100,
  pressure: 0.08,
} as const;
const OTHER = Object.keys(UNIT) as (keyof typeof UNIT)[];
const UNITS = [...LIFE_UNITS, ...OTHER.map((k) => UNIT[k])];

/**
 * Each unit's lowest value: every weight but rested stays at zero or above,
 * and pressure at 0.5 or above. A negative worth for Life, a card or a
 * Character would have Pro throw them away.
 */
const FLOORS = [...LIFE_UNITS.map(() => 0), ...OTHER.map((k) => (k === 'rested' ? -Infinity : k === 'pressure' ? 0.5 / UNIT.pressure : 0))];

/** The weights as one list of numbers, each in its own unit. */
export function toUnits(w: ScoreWeights): number[] {
  return [...LIFE_UNITS.map((s, i) => w.lifeSteps[i]! / s), ...OTHER.map((k) => w[k] / UNIT[k])];
}

/** The weights a list of units stands for, rounded as PRO_WEIGHTS keeps them. */
export function fromUnits(u: readonly number[]): ScoreWeights {
  const at = (i: number) => Math.max(FLOORS[i]!, u[i]!) * UNITS[i]!;
  const n = LIFE_UNITS.length;
  const other = Object.fromEntries(
    OTHER.map((k, j) => [k, k === 'characterPower' || k === 'pressure' ? +at(n + j).toFixed(3) : Math.round(at(n + j))]),
  ) as Omit<ScoreWeights, 'lifeSteps'>;
  return { lifeSteps: LIFE_UNITS.map((_, i) => Math.round(at(i))), ...other };
}

export interface Position {
  game: number;
  sides: [SideFeatures, SideFeatures];
  /** 1 when the seat to move went on to win, 0 when it lost. */
  won: number;
}

type Job =
  | { kind: 'fit'; game: number; seedBase: string }
  | { kind: 'gate'; round: number; seedBase: string; steps: number; split: number; a: ScoreWeights; b: ScoreWeights };

interface PairResult {
  round: number;
  games: BotGameResult[];
}

function problemsOf(games: readonly BotGameResult[]): string[] {
  return games.flatMap((g) => [
    ...g.illegalMoves.map((m) => `game ${g.game}: illegal ${JSON.stringify(m)}`),
    ...g.problems.map((p) => `game ${g.game}: ${p}`),
  ]);
}

/** One Medium game's turn-start positions, labelled by its result; none from a game without a winner. */
function fitGame(game: number, seedBase: string): { positions: Position[]; problems: string[] } {
  const seen: { seat: Seat; sides: [SideFeatures, SideFeatures] }[] = [];
  const steps = Object.fromEntries(BOT_LEVELS.map((l) => [l, 0])) as Record<BotLevel, number>;
  const result = playBotGame(game, {
    seedBase,
    a: 'medium',
    b: 'medium',
    mix: false,
    steps,
    decks: Math.floor(game / 2) % 2 === 0 ? 'gauntlet' : 'random',
    onTurn: (match) => {
      const seat = match.state.activeSeat as Seat;
      seen.push({ seat, sides: features(match.state, seat) });
    },
  });
  const problems = problemsOf([result]);
  if (!result.winner || problems.length) return { positions: [], problems };
  return { positions: seen.map(({ seat, sides }) => ({ game, sides, won: seat === result.winner ? 1 : 0 })), problems };
}

function gatePair(job: Extract<Job, { kind: 'gate' }>): PairResult {
  const steps = Object.fromEntries(BOT_LEVELS.map((l) => [l, job.steps])) as Record<BotLevel, number>;
  const options = {
    seedBase: job.seedBase,
    a: 'pro' as const,
    b: 'pro' as const,
    mix: false,
    steps,
    decks: 'gauntlet' as const,
    split: job.split,
    weights: { a: job.a, b: job.b },
  };
  return { round: job.round, games: [2 * job.round, 2 * job.round + 1].map((g) => playBotGame(g, options)) };
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

/** Runs the jobs `next` hands out on `workers` threads until it returns null. */
async function pool<R>(workers: number, next: () => Job | null, done: (r: R) => void): Promise<void> {
  await Promise.all(
    Array.from({ length: workers }, () => {
      const worker = new Worker(new URL(import.meta.url));
      return new Promise<void>((resolve, reject) => {
        const feed = () => {
          const job = next();
          if (!job) void worker.terminate().then(() => resolve());
          else worker.postMessage(job);
        };
        worker.on('message', (r: R) => {
          done(r);
          feed();
        });
        worker.on('error', reject);
        feed();
      });
    }),
  );
}

/** The chance of a win Pro's search reads in a score (tree.ts's valueOf). */
export const winChance = (score: number) => 0.5 + 0.5 * Math.tanh(score / VALUE_SCALE);

/** The mean log loss of the weights' win chances over the positions. */
export function logLoss(positions: readonly Position[], w: ScoreWeights): number {
  let loss = 0;
  for (const p of positions) {
    const chance = Math.min(1 - 1e-9, Math.max(1e-9, winChance(scoreFeatures(p.sides, w))));
    loss -= p.won ? Math.log(chance) : Math.log(1 - chance);
  }
  return loss / positions.length;
}

/** How a position's score moves with each weight of toUnits' order, per unit. */
function scoreGradient([me, them]: readonly [SideFeatures, SideFeatures], w: ScoreWeights): number[] {
  const n = LIFE_UNITS.length;
  const extra = (life: number) => Math.max(0, life - n);
  let theirLife = 0;
  for (let i = 0; i < them.life; i++) theirLife += w.lifeSteps[i] ?? w.extraLife;
  const perWeight: Record<keyof typeof UNIT, number> = {
    extraLife: extra(me.life) - w.pressure * extra(them.life),
    handCard: me.hand - them.hand,
    counter: me.handCounter - them.handCounter,
    characterBase: me.characters - them.characters,
    characterCost: me.cost - them.cost,
    characterPower: me.power - them.power,
    rested: -(me.rested - them.rested),
    blocker: me.blockers - them.blockers,
    activeDon: me.activeDon - them.activeDon,
    pressure: -theirLife,
  };
  const life = LIFE_UNITS.map((_, i) => (me.life > i ? 1 : 0) - w.pressure * (them.life > i ? 1 : 0));
  return [...life, ...OTHER.map((k) => perWeight[k])].map((d, i) => d * UNITS[i]!);
}

/**
 * The weights that minimise the log loss over the positions plus `pull`
 * times the squared distance from HARD_WEIGHTS in units, by Adam.
 */
export function fit(positions: readonly Position[], pull: number, rounds: number): ScoreWeights {
  const start = toUnits(HARD_WEIGHTS);
  let u = [...start];
  const m = u.map(() => 0);
  const v = u.map(() => 0);
  const rate = 0.05;
  for (let t = 1; t <= rounds; t++) {
    const w = fromUnits(u);
    const grad = u.map((x, i) => 2 * pull * (x - start[i]!));
    for (const p of positions) {
      // The log loss's slope in the score, for chance = sigmoid(2 score / VALUE_SCALE).
      const slope = ((winChance(scoreFeatures(p.sides, w)) - p.won) * 2) / VALUE_SCALE / positions.length;
      const g = scoreGradient(p.sides, w);
      for (let i = 0; i < u.length; i++) grad[i]! += slope * g[i]!;
    }
    u = u.map((x, i) => {
      m[i] = 0.9 * m[i]! + 0.1 * grad[i]!;
      v[i] = 0.999 * v[i]! + 0.001 * grad[i]! ** 2;
      const step = (rate * (m[i]! / (1 - 0.9 ** t))) / (Math.sqrt(v[i]! / (1 - 0.999 ** t)) + 1e-12);
      return Math.max(FLOORS[i]!, x - step);
    });
  }
  return fromUnits(u);
}

async function tune(workers: number, out: string): Promise<number> {
  const games = Number(arg('games', '2000'));
  const seedBase = arg('seed', 'sandpiece-tune');
  const pull = Number(arg('pull', '0.0005'));
  const rounds = Number(arg('rounds', '600'));
  const positions: Position[] = [];
  const problems: string[] = [];
  let next = 0;
  let played = 0;
  const started = Date.now();
  await pool<{ positions: Position[]; problems: string[] }>(
    workers,
    () => (next < games ? { kind: 'fit', game: next++, seedBase } : null),
    (r) => {
      positions.push(...r.positions);
      problems.push(...r.problems);
      if (++played % 100 === 0) console.log(`${played}/${games} games, ${positions.length} positions, ${Math.round((Date.now() - started) / 60000)} min`);
    },
  );
  for (const p of problems.slice(0, 20)) console.log(p);
  if (arg('positions', '')) writeFileSync(arg('positions', ''), JSON.stringify(positions));
  const held = positions.filter((p) => p.game % 5 === 0);
  const train = positions.filter((p) => p.game % 5 !== 0);
  const weights = fit(train, pull, rounds);
  const summary = {
    games,
    seedBase,
    positions: positions.length,
    trainPositions: train.length,
    heldOutPositions: held.length,
    problems: problems.length,
    pull,
    rounds,
    logLoss: {
      train: { hard: +logLoss(train, HARD_WEIGHTS).toFixed(4), tuned: +logLoss(train, weights).toFixed(4) },
      heldOut: { hard: +logLoss(held, HARD_WEIGHTS).toFixed(4), tuned: +logLoss(held, weights).toFixed(4) },
    },
    minutes: Math.round((Date.now() - started) / 60000),
    weights,
  };
  console.log(JSON.stringify(summary, null, 2));
  writeFileSync(out, JSON.stringify(summary, null, 1));
  return problems.length === 0 ? 0 : 1;
}

async function gate(workers: number, steps: number, split: number, out: string): Promise<number> {
  const games = Number(arg('games', '400'));
  if (games % 2) throw new Error('--games takes an even number: games come in pairs.');
  const seedBase = arg('seed', 'sandpiece-score-gate');
  const file = arg('weights', '');
  const tuned = file ? (JSON.parse(readFileSync(file, 'utf8')) as { weights: ScoreWeights }).weights : PRO_WEIGHTS;
  const results: PairResult[] = [];
  let round = 0;
  const started = Date.now();
  const needed = Math.ceil(GATE_SHARE * games);
  // Once the tuned weights have their wins, or have lost too many games to
  // reach them, the rest cannot change the verdict, so no more pairs start:
  // a pro game at this budget takes over an hour of one processor.
  const decided = () => {
    const all = results.flatMap((r) => r.games);
    const wins = all.filter((g) => g.winnerSide === 'a').length;
    return wins >= needed || all.length - wins > games - needed;
  };
  await pool<PairResult>(
    workers,
    () => (round < games / 2 && !decided() ? { kind: 'gate', round: round++, seedBase, steps, split, a: tuned, b: HARD_WEIGHTS } : null),
    (r) => {
      results.push(r);
      // Each pair is kept as it finishes, so a run stopped early still leaves every game it played.
      if (out) appendFileSync(`${out}.games.jsonl`, `${JSON.stringify(r)}\n`);
      const won = results.reduce((n, p) => n + p.games.filter((g) => g.winnerSide === 'a').length, 0);
      console.log(`${results.length * 2}/${games} games played, tuned won ${won}`);
    },
  );
  const all = results.flatMap((r) => r.games);
  const wins = all.filter((g) => g.winnerSide === 'a').length;
  const problems = problemsOf(all);
  const [low, high] = wilson(wins, all.length);
  const summary = {
    games,
    played: all.length,
    winsNeeded: needed,
    steps,
    split,
    seedBase,
    tuned,
    tunedWins: wins,
    hardWeightsWins: all.filter((g) => g.winnerSide === 'b').length,
    unfinished: all.filter((g) => !g.finished).length,
    tunedWinRate: +(wins / all.length).toFixed(3),
    tunedWinRate95: [+low.toFixed(3), +high.toFixed(3)],
    problems: problems.length,
    gate: GATE_SHARE,
    passed: wins >= needed && problems.length === 0,
    minutes: Math.round((Date.now() - started) / 60000),
  };
  console.log(JSON.stringify(summary, null, 2));
  for (const p of problems.slice(0, 20)) console.log(p);
  if (out) writeFileSync(out, JSON.stringify({ summary }, null, 1));
  return summary.passed ? 0 : 1;
}

async function main(): Promise<number> {
  setPriority(constants.priority.PRIORITY_LOW);
  const workers = Number(arg('workers', String(Math.max(1, Math.min(14, cpus().length - 2)))));
  if (!process.argv.includes('--gate')) return tune(workers, arg('out', 'tune-score.json'));
  return gate(workers, Number(arg('steps', '400')), Number(arg('split', '1')), arg('out', ''));
}

if (!isMainThread && import.meta.main) {
  parentPort!.on('message', (job: Job) => parentPort!.postMessage(job.kind === 'fit' ? fitGame(job.game, job.seedBase) : gatePair(job)));
} else if (import.meta.main) {
  process.exitCode = await main();
}

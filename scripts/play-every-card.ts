// Plays every card in the pool at least once through Sandpiece's engine
// adapter and fails if the engine errs on any of them.
//
//   npm run test:cards                               every card, 6 worker threads
//   npm run test:cards -- --cards OP01-016,ST01-012 --workers 1 --out results.json
//
// Each card gets a scripted, seeded scenario on a mid-game board:
// - Characters, Stages and Events with a [Main] effect are played from hand
//   with 10 DON!! ready;
// - Events that only work as a [Counter] are played in the Counter step of an
//   attack on their Leader;
// - Leaders lead a match from that board;
// - the DON!! card is attached to a Leader.
// A card with a [Trigger] also has it activated from Life. After the card is
// played, both players play on with seeded random legal moves until two more
// turns end. An engine error is a move the adapter offered that the engine
// refused, an exception, or a position with no legal move.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { getCard } from '@tcg/op-cards';
import { cards as allCards } from '../src/catalog/pool.ts';
import { createTestMatchState, type PlayerFixture } from '@tcg/op-engine';
import type { OPCard } from '@tcg/op-types';
import {
  applyMove,
  chooseMove,
  legalMoves,
  otherSeat,
  type Match,
  type Move,
  type Seat,
} from '../src/engine/adapter.ts';
import { buildDeck, cardsForLeader, leaders } from '../src/engine/decks.ts';
import { playOut, type PlayoutProblem } from '../src/engine/playout.ts';

export type PlayedAs = 'main' | 'counter' | 'leader' | 'don';

export interface CardResult {
  cardId: string;
  cardType: string;
  played: PlayedAs | null;
  /** Why it could not be played, when it was not. */
  notPlayed?: string;
  /** Whether a [Trigger] was activated from Life; null when the card has none. */
  triggered: boolean | null;
  leader: string;
  problems: PlayoutProblem[];
  judgePrompts: number;
  ms: number;
}

const SEED = 'every-card';
// Two more turns after the card is played: one for the opponent to answer
// it and one for it to act again (attack, [Activate: Main], end-of-turn).
const TURNS_AFTER = 2;
const MAX_MOVES_AFTER = 400;

let leadersByCard: Map<string, string[]> | null = null;

/** Leaders whose decks may hold the card, in card-number order. */
function leadersFor(card: OPCard): string[] {
  if (!leadersByCard) {
    leadersByCard = new Map();
    for (const leader of leaders()) {
      for (const c of cardsForLeader(leader.id)) {
        const list = leadersByCard.get(c.id) ?? [];
        list.push(leader.id);
        leadersByCard.set(c.id, list);
      }
    }
  }
  const legal = leadersByCard.get(card.id) ?? [];
  if (legal.length > 0) return legal;
  return leaders()
    .filter((l) => l.color.some((c) => card.color.includes(c)))
    .map((l) => l.id);
}

function opponentFor(leaderId: string): string {
  const ids = leaders().map((l) => l.id).filter((id) => id !== leaderId);
  return ids[(ids.length * 7 + leaderId.length * 13) % ids.length]!;
}

const isCharacter = (id: string) => getCard(id).cardType === 'character';

/** A mid-game board for one side, built from a seeded legal deck. */
function sideFixture(leaderId: string, seed: string, inHand: string[]): PlayerFixture {
  const deck = buildDeck(leaderId, seed).main;
  const characters = deck.filter(isCharacter).filter((id) => !getCard(id).effects?.effects?.length).slice(0, 2);
  const rest = [...deck];
  for (const id of characters) rest.splice(rest.indexOf(id), 1);
  return {
    leaderCardId: leaderId,
    hand: [...inHand, ...rest.slice(0, 4)],
    life: rest.slice(4, 8),
    trash: rest.slice(8, 12),
    deck: rest.slice(12, 40),
    character: characters,
    activeDon: 10,
  };
}

function boardFor(
  card: OPCard,
  leaderId: string,
  options: { activeSeat: Seat; southHand?: string[]; southLife?: string[] },
): Match {
  const south = sideFixture(leaderId, `${SEED}:${card.id}`, options.southHand ?? []);
  if (options.southLife) south.life = options.southLife;
  const north = sideFixture(opponentFor(leaderId), `${SEED}:${card.id}:north`, []);
  // The attacking side's Characters have been out since an earlier turn.
  const state = createTestMatchState(south, north, {
    seed: `${SEED}:${card.id}`,
    activeSeat: options.activeSeat,
    turnNumber: 3,
  });
  return { state };
}

function instanceOf(match: Match, cardId: string, seat: Seat, zone: string): string | undefined {
  return Object.values(match.state.cards).find(
    (c) => c.cardId === cardId && c.controller === seat && c.zone === zone,
  )?.instanceId;
}

function playOn(match: Match, seed: string) {
  const until = match.state.turnNumber + TURNS_AFTER;
  return playOut(match, { seed, maxMoves: MAX_MOVES_AFTER, until: (m) => m.state.turnNumber >= until });
}

interface Attempt {
  played: boolean;
  match: Match;
  problems: PlayoutProblem[];
  judgePrompts: number;
  reason?: string;
}

/** Plays the card from hand in the Main Phase, then plays on. */
function tryMain(card: OPCard, leaderId: string): Attempt {
  let match = boardFor(card, leaderId, { activeSeat: 'south', southHand: [card.id] });
  const instance = instanceOf(match, card.id, 'south', 'hand')!;
  const play = legalMoves(match, 'south').find(
    (m) => m.command.type === 'playCard' && m.command.instanceId === instance,
  );
  if (!play) return { played: false, match, problems: [], judgePrompts: 0, reason: 'not offered in the Main Phase' };
  const result = applyMove(match, play);
  if (!result.accepted) {
    return {
      played: false,
      match,
      problems: [{ kind: 'illegal-move', detail: `${play.label}: ${result.reason}`, turn: 3 }],
      judgePrompts: 0,
    };
  }
  match = result.match;
  const after = playOn(match, `${SEED}:${card.id}:main`);
  return { played: true, match: after.match, problems: after.problems, judgePrompts: after.judgePrompts };
}

/**
 * North attacks South's Leader; South answers in the Counter step with the
 * card when `counter` is set, and activates a Life [Trigger] when one is revealed.
 */
function tryDefence(card: OPCard, leaderId: string, use: 'counter' | 'trigger'): Attempt & { triggered: boolean } {
  let match = boardFor(card, leaderId, {
    activeSeat: 'north',
    southHand: use === 'counter' ? [card.id] : [],
    ...(use === 'trigger' ? { southLife: [card.id] } : {}),
  });
  const southLeader = match.state.players.south.leaderInstanceId;
  const attack = legalMoves(match, 'north').find(
    (m) => m.command.type === 'declareAttack' && m.command.targetId === southLeader,
  );
  const fail = (reason: string, problems: PlayoutProblem[] = []) => ({
    played: false,
    triggered: false,
    match,
    problems,
    judgePrompts: 0,
    reason,
  });
  if (!attack) return fail('no attack on the Leader was offered');
  let result = applyMove(match, attack);
  if (!result.accepted) return fail('', [{ kind: 'illegal-move', detail: `${attack.label}: ${result.reason}`, turn: 3 }]);
  match = result.match;
  let played = false;
  let triggered = false;
  // Answer the battle's prompts by hand until it ends: block with nothing,
  // counter with the card, take damage and activate the trigger.
  for (let step = 0; step < 40 && match.state.battle; step++) {
    const prompt = match.state.promptQueue.find((p) => p.status === 'pending');
    if (!prompt || prompt.seat === 'judge') break;
    const seat = prompt.seat as Seat;
    const moves = legalMoves(match, seat);
    let pick: Move | undefined;
    const counterInstance = instanceOf(match, card.id, 'south', 'hand');
    if (use === 'counter' && !played && prompt.resolutionContext?.intent === 'battleCounter' && counterInstance) {
      const spec = moves.find((m) => m.choice)?.choice;
      const own = moves.find((m) => m.command.type === 'resolvePrompt' && m.command.selectedIds?.[0] === counterInstance);
      if (own) pick = own;
      else if (spec) {
        const command = chooseMove(spec, seat, [counterInstance]);
        pick = { id: 'counter', seat, label: 'counter', command };
      }
      if (pick) played = true;
    } else if (use === 'trigger' && prompt.options.some((o) => o.id === 'activate')) {
      pick = moves.find((m) => m.command.type === 'resolvePrompt' && m.command.optionId === 'activate');
      if (pick) triggered = true;
    }
    pick ??= moves.find((m) => m.command.type === 'resolvePrompt' && (m.command.selectedIds?.length ?? 1) === 0) ?? moves[0];
    if (!pick) break;
    result = applyMove(match, pick);
    if (!result.accepted) {
      return {
        played: false,
        triggered: false,
        match,
        problems: [{ kind: 'illegal-move', detail: `${pick.label}: ${result.reason}`, turn: 3 }],
        judgePrompts: 0,
      };
    }
    match = result.match;
  }
  const after = playOn(match, `${SEED}:${card.id}:${use}`);
  return {
    played: use === 'counter' ? played : triggered,
    triggered,
    match: after.match,
    problems: after.problems,
    judgePrompts: after.judgePrompts,
    reason: use === 'counter' && !played ? 'not offered in the Counter step' : undefined,
  };
}

/** The Leader leads a match from a mid-game board; its [Activate: Main] is used if offered. */
function tryLeader(card: OPCard): Attempt {
  let match = boardFor(card, card.id, { activeSeat: 'south' });
  const activate = legalMoves(match, 'south').find(
    (m) => m.command.type === 'activateEffect' && m.command.sourceInstanceId === match.state.players.south.leaderInstanceId,
  );
  if (activate) {
    const result = applyMove(match, activate);
    if (!result.accepted) {
      return { played: false, match, problems: [{ kind: 'illegal-move', detail: `${activate.label}: ${result.reason}`, turn: 3 }], judgePrompts: 0 };
    }
    match = result.match;
  }
  const after = playOn(match, `${SEED}:${card.id}:leader`);
  return { played: true, match: after.match, problems: after.problems, judgePrompts: after.judgePrompts };
}

function tryDon(card: OPCard): Attempt {
  const leaderId = leaders()[0]!.id;
  const match = boardFor(card, leaderId, { activeSeat: 'south' });
  const attach = legalMoves(match, 'south').find((m) => m.command.type === 'attachDon');
  if (!attach) return { played: false, match, problems: [], judgePrompts: 0, reason: 'no DON!! attach was offered' };
  const result = applyMove(match, attach);
  if (!result.accepted) {
    return { played: false, match, problems: [{ kind: 'illegal-move', detail: `${attach.label}: ${result.reason}`, turn: 3 }], judgePrompts: 0 };
  }
  const after = playOn(result.match, `${SEED}:don`);
  return { played: true, match: after.match, problems: after.problems, judgePrompts: after.judgePrompts };
}

const hasTrigger = (card: OPCard) =>
  ('trigger' in card && Boolean(card.trigger)) ||
  Boolean(card.effects?.effects?.some((e) => e.trigger === 'trigger'));

const isCounterEvent = (card: OPCard) =>
  card.cardType === 'event' && Boolean(card.effects?.effects?.some((e) => e.trigger === 'counter'));

export function playCard(cardId: string): CardResult {
  const started = performance.now();
  const card = getCard(cardId);
  const problems: PlayoutProblem[] = [];
  let judged = 0;
  let played: PlayedAs | null = null;
  let notPlayed: string | undefined;
  let triggered: boolean | null = null;
  let leader = card.cardType === 'leader' ? card.id : '';
  const collect = (a: { problems: PlayoutProblem[]; judgePrompts: number }) => {
    problems.push(...a.problems);
    judged += a.judgePrompts;
  };
  try {
    if (card.cardType === 'leader') {
      const a = tryLeader(card);
      collect(a);
      if (a.played) played = 'leader';
    } else if (card.cardType === 'don') {
      const a = tryDon(card);
      collect(a);
      if (a.played) played = 'don';
      else notPlayed = a.reason;
    } else {
      // Some cards need a particular Leader (its name or type) to be played;
      // try the Leaders that may use the card until one plays it.
      const reasons: string[] = [];
      for (const candidate of leadersFor(card).slice(0, 6)) {
        leader = candidate;
        const main = tryMain(card, candidate);
        collect(main);
        if (main.played) {
          played = 'main';
          break;
        }
        if (main.problems.length > 0) break;
        if (isCounterEvent(card)) {
          const counter = tryDefence(card, candidate, 'counter');
          collect(counter);
          if (counter.played) {
            played = 'counter';
            break;
          }
          if (counter.problems.length > 0) break;
          reasons.push(`${candidate}: ${main.reason}; ${counter.reason}`);
        } else {
          reasons.push(`${candidate}: ${main.reason}`);
        }
      }
      if (!played) notPlayed = reasons.join(' | ') || 'no Leader shares its colour';
      if (hasTrigger(card) && leader) {
        const trigger = tryDefence(card, leader, 'trigger');
        collect(trigger);
        triggered = trigger.triggered;
      }
    }
  } catch (error) {
    problems.push({ kind: 'engine-threw', detail: String((error as Error)?.stack ?? error).slice(0, 600), turn: 0 });
  }
  return {
    cardId,
    cardType: card.cardType,
    played,
    ...(notPlayed && !played ? { notPlayed } : {}),
    triggered,
    leader,
    problems,
    judgePrompts: judged,
    ms: Math.round(performance.now() - started),
  };
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

async function main(): Promise<number> {
  const only = arg('cards', '');
  const ids = only ? only.split(',') : allCards.map((c) => c.id);
  const workers = Math.min(Number(arg('workers', String(Math.min(6, cpus().length)))), ids.length);
  const out = arg('out', '');
  const results: CardResult[] = [];
  const started = Date.now();
  let next = 0;
  await Promise.all(
    Array.from({ length: workers }, () => {
      const worker = new Worker(new URL(import.meta.url));
      return new Promise<void>((resolve, reject) => {
        const feed = () => {
          if (next >= ids.length) {
            void worker.terminate().then(() => resolve());
            return;
          }
          worker.postMessage(ids[next++]);
        };
        worker.on('message', (r: CardResult) => {
          results.push(r);
          if (results.length % 100 === 0) console.log(`${results.length}/${ids.length} cards played`);
          feed();
        });
        worker.on('error', reject);
        feed();
      });
    }),
  );
  results.sort((a, b) => a.cardId.localeCompare(b.cardId));
  const notPlayed = results.filter((r) => !r.played);
  const withProblems = results.filter((r) => r.problems.length > 0);
  const summary = {
    cards: results.length,
    played: results.length - notPlayed.length,
    playedAs: Object.fromEntries(
      (['main', 'counter', 'leader', 'don'] as const).map((k) => [k, results.filter((r) => r.played === k).length]),
    ),
    withTrigger: results.filter((r) => r.triggered !== null).length,
    triggersActivated: results.filter((r) => r.triggered === true).length,
    cardsWithEngineErrors: withProblems.length,
    judgePrompts: results.reduce((n, r) => n + r.judgePrompts, 0),
    seconds: Math.round((Date.now() - started) / 1000),
  };
  console.log(JSON.stringify(summary, null, 2));
  for (const r of notPlayed.slice(0, 30)) console.log(`not played ${r.cardId}: ${r.notPlayed}`);
  for (const r of withProblems.slice(0, 30)) console.log(`engine error ${r.cardId}: ${JSON.stringify(r.problems)}`);
  if (out) writeFileSync(out, JSON.stringify({ summary, results }, null, 1));
  return notPlayed.length === 0 && withProblems.length === 0 ? 0 : 1;
}

if (!isMainThread) {
  void workerData;
  parentPort!.on('message', (cardId: string) => {
    let result: CardResult;
    try {
      result = playCard(cardId);
    } catch (error) {
      const detail = String((error as Error)?.stack ?? error).slice(0, 600);
      result = { cardId, cardType: '?', played: null, triggered: null, leader: '', problems: [{ kind: 'engine-threw', detail, turn: 0 }], judgePrompts: 0, ms: 0 };
    }
    parentPort!.postMessage(result);
  });
} else if (import.meta.main) {
  process.exitCode = await main();
}

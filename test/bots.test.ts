// The computer opponents the approved plan asks for: a bot sees only its
// seat's view and legal moves, plays only legal moves, and the hard and pro
// levels take a line that wins in every guess at the hidden cards. The
// captain added the pro level, which must not peek at hidden cards either,
// and later asked for a much stronger pro: the plan for it grows a tree over
// pro's turn, searches its defence and redraw, plays each reply in both
// engine styles, and keeps the earlier pro as pro-sampling to measure it.
// `npm run test:bots` plays the full benchmarks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyCommand, createTestMatchState, type EngineCommand } from '@tcg/op-engine';
import {
  applyMove,
  createMatch,
  legalMoves,
  seatsToMove,
  type Match,
  type Move,
  type Seat,
} from '../src/engine/adapter.ts';
import { allCards } from '@tcg/op-cards';
import type { OPCard } from '@tcg/op-types';
import { buildDeck, leaders } from '../src/engine/decks.ts';
import { playOut } from '../src/engine/playout.ts';
import { canSee, HIDDEN_CARD, seatView } from '../src/engine/seat-view.ts';
import { decide, mergeReplies, splitRequest } from '../src/bots/decide.ts';
import { BotMemory, botRequest, checkDecision } from '../src/bots/host.ts';
import { createBot, type BotWorker } from '../src/bots/client.ts';
import { BotPool } from '../src/bots/pool.ts';
import { decisionCommand } from '../src/bots/policy.ts';
import { fillHidden } from '../src/bots/sample.ts';
import { mergeParts, PRO_SAMPLING, searchShare } from '../src/bots/search.ts';
import { mergeTree, proSearch, replyValues, widen } from '../src/bots/tree.ts';
import { sensibleMoves } from '../src/bots/sense.ts';
import { BALANCED, pendingPrompt, styleCommand } from '../src/bots/policy.ts';
import { BOT_LEVELS, PRO_GUESSES, type BotBudget, type BotLevel, type BotReply } from '../src/bots/protocol.ts';
import { BotServer, SUGGEST_UPDATE_MS, type WorkerReply, type WorkerRequest } from '../src/bots/serve.ts';
import { mergeSuggestions, suggest, SUGGESTED_MOVES, type Suggestions } from '../src/bots/suggest.ts';
import { SuggestAsker } from '../src/bots/suggest-asker.ts';
import { savedDeckTypes } from '../src/field/deck-types.ts';

// Zoro (red) against Crocodile (blue), the adapter tests' starter Leaders.
const SOUTH_LEADER = 'ST01-001';
const NORTH_LEADER = 'ST03-001';
// Small fixed budgets keep the searching levels quick and the same on any computer.
const BUDGET = { ms: Infinity, steps: 16 };

type MoveAsk = Extract<WorkerRequest, { request: unknown }>;

/**
 * Stands in for a browser's Web Worker: each message crosses a structured
 * clone, as postMessage does, and the worker's own BotServer answers it.
 * posted keeps the move requests.
 */
function standInWorker(posted: MoveAsk[] = []): BotWorker {
  const listeners: ((event: MessageEvent<WorkerReply>) => void)[] = [];
  const server = new BotServer();
  return {
    postMessage(message) {
      const copy = structuredClone(message);
      if ('request' in copy) posted.push(copy);
      queueMicrotask(() =>
        server.handle(copy, (reply) => listeners.forEach((l) => l({ data: structuredClone(reply) } as MessageEvent<WorkerReply>))),
      );
    },
    addEventListener(_type, l) {
      listeners.push(l);
    },
    terminate() {},
  };
}

/** Pro's move with its guesses split across stand-in workers, as the board's page splits them. */
async function splitPro(match: Match, workers: number, budget: BotBudget, posted: MoveAsk[] = [], level: BotLevel = 'pro') {
  const bot = createBot(level, { seed: 'same-seed', budget, workers, createWorker: () => standInWorker(posted) });
  try {
    return await bot.choose(match, 'south');
  } finally {
    bot.dispose();
  }
}

function northHidden(match: Match): string[] {
  return Object.values(match.state.cards)
    .filter((c) => c.owner === 'north' && c.zone !== 'leader' && !canSee('south', c))
    .map((c) => c.instanceId);
}

// North plays plain blue Characters with no effects, each of which has
// another plain blue Character of the same cost, power and counter: swapping
// one for its stand-in changes the card and nothing the rules do with it.
const plain = (c: OPCard) => c.cardType === 'character' && !('effects' in c) && c.color.includes('blue');
const ruling = (c: OPCard) => JSON.stringify(c.cardType === 'character' ? [c.cost, c.power, c.counter] : []);
function standIns(): Map<string, string> {
  const pairs = new Map<string, string>();
  const used = new Set<string>();
  for (const card of allCards.filter(plain)) {
    if (used.has(card.id) || pairs.size >= 13) continue;
    const twin = allCards.find((c) => plain(c) && c.id !== card.id && !used.has(c.id) && ruling(c) === ruling(card));
    if (!twin) continue;
    pairs.set(card.id, twin.id);
    used.add(card.id).add(twin.id);
  }
  return pairs;
}

let twins: { a: Match; b: Match; swapped: number } | null = null;
/**
 * Two matches that differ only in cards north holds unseen: the same seed
 * and the same moves, but every north card still hidden from south at the
 * end is its stand-in in the second match.
 */
function twinMatches(): { a: Match; b: Match; swapped: number } {
  if (twins) return twins;
  const seed = 'fair';
  const pairs = standIns();
  const northMain = [...pairs.keys()].flatMap((id) => [id, id, id, id]).slice(0, 50);
  const south = buildDeck(SOUTH_LEADER, seed);
  const start = (main: string[]) =>
    createMatch({ seed, firstPlayer: 'south', players: { south, north: { leader: NORTH_LEADER, main } } });
  // Stop on a main-phase decision of south's with a few turns behind it.
  const prefix = playOut(start(northMain), {
    seed,
    maxMoves: 400,
    until: (m) =>
      m.state.turnNumber >= 5 &&
      m.state.activeSeat === 'south' &&
      m.state.phase === 'main' &&
      seatsToMove(m)[0] === 'south' &&
      !m.state.promptQueue.some((p) => p.status === 'pending'),
  });
  const a = prefix.match;
  // The engine shuffles a deck the same way whatever cards it holds, so a
  // deck of 50 different cards shows which deck-list entry became which card.
  const distinct = allCards.filter((c) => c.cardType === 'character').slice(0, 50).map((c) => c.id);
  const probe = start(distinct).state;
  const mainB = [...northMain];
  let swapped = 0;
  for (const id of northHidden(a)) {
    const entry = distinct.indexOf(probe.cards[id]!.cardId);
    mainB[entry] = pairs.get(northMain[entry]!)!;
    swapped++;
  }
  let b = start(mainB);
  for (const move of prefix.history) {
    const result = applyMove(b, move);
    assert.ok(result.accepted, `the twin refused ${move.label}: ${result.reason}`);
    b = result.match;
  }
  twins = { a, b, swapped };
  return twins;
}

test("a seat view masks the other hand, both decks, face-down Life, the seed and the other deck list", () => {
  const { a } = twinMatches();
  const view = seatView(a, 'south');
  const hidden = northHidden(a);
  assert.ok(hidden.length > 30);
  for (const id of hidden) assert.equal(view.state.cards[id]!.cardId, HIDDEN_CARD);
  for (const id of a.state.players.north.hand) assert.equal(view.state.cards[id]!.cardId, HIDDEN_CARD);
  for (const id of a.state.players.south.deck) assert.equal(view.state.cards[id]!.cardId, HIDDEN_CARD);
  for (const id of a.state.players.south.hand) assert.equal(view.state.cards[id]!.cardId, a.state.cards[id]!.cardId);
  assert.notEqual(view.state.config.seed, a.state.config.seed);
  assert.deepEqual(view.state.config.players.north.mainDeck, []);
  assert.deepEqual(view.state.config.players.south.mainDeck, a.state.config.players.south.mainDeck);
});

test('matches differing only in the opponent hidden cards give the same view and the same choice at every level', () => {
  const { a, b, swapped } = twinMatches();
  // The twins really differ where south cannot see, hand included.
  const differing = northHidden(a).filter((id) => a.state.cards[id]!.cardId !== b.state.cards[id]!.cardId);
  assert.equal(differing.length, swapped);
  assert.ok(a.state.players.north.hand.length > 0);
  assert.ok(a.state.players.north.hand.every((id) => differing.includes(id)), 'a hand card is the same');

  assert.deepEqual(seatView(b, 'south'), seatView(a, 'south'));
  assert.ok(legalMoves(a, 'south').length > 1);
  for (const level of BOT_LEVELS) {
    // The plan a reply leaves for the bot's next moves must not differ
    // either, nor what the seat's memory of the match sends pro.
    const choose = (m: Match) => {
      const request = botRequest(m, 'south', level, 'same-seed', { budget: BUDGET, memory: new BotMemory() });
      const { decision, plan } = decide(request);
      return { decision, plan, revealed: request.revealed };
    };
    assert.deepEqual(choose(b), choose(a), `${level} chose differently`);
  }
});

test("a guess keeps the seat's own unseen cards to its deck list and never deals more than 4 copies", () => {
  const { a } = twinMatches();
  const view = seatView(a, 'south');
  const guess = fillHidden(view, 'guess');
  const count = (ids: string[]) => ids.reduce((m, id) => m.set(id, (m.get(id) ?? 0) + 1), new Map<string, number>());
  const southCards = Object.values(guess.cards).filter((c) => c.owner === 'south' && c.zone !== 'leader');
  assert.deepEqual(count(southCards.map((c) => c.cardId)), count(a.state.config.players.south.mainDeck));
  const northCards = Object.values(guess.cards).filter((c) => c.owner === 'north' && c.zone !== 'leader');
  assert.ok(northCards.every((c) => c.cardId !== HIDDEN_CARD));
  for (const [id, n] of count(northCards.map((c) => c.cardId))) assert.ok(n <= 4, `${id} dealt ${n} times`);
  // With open deck lists the guess is exactly north's list.
  const open = fillHidden(view, 'guess', a.state.config.players.north.mainDeck);
  const openNorth = Object.values(open.cards).filter((c) => c.owner === 'north' && c.zone !== 'leader');
  assert.deepEqual(count(openNorth.map((c) => c.cardId)), count(a.state.config.players.north.mainDeck));
});

test('every level answers positions across a seeded game with a move the engine accepts', () => {
  const start = createMatch({
    seed: 'levels',
    players: { south: buildDeck(SOUTH_LEADER, 'levels'), north: buildDeck(NORTH_LEADER, 'levels') },
  });
  const game = playOut(start, { seed: 'levels', maxMoves: 160 });
  let m = start;
  let asked = 0;
  for (const [i, move] of game.history.entries()) {
    if (i % 20 === 0) {
      for (const seat of seatsToMove(m)) {
        for (const level of BOT_LEVELS) {
          const request = structuredClone(botRequest(m, seat, level, `levels:${i}`, { budget: BUDGET }));
          const checked = checkDecision(decide(request).decision, request.moves);
          assert.ok(checked.ok, `${level}: ${!checked.ok && checked.reason}`);
          assert.ok(applyMove(m, checked.command).accepted, `${level} chose a move the engine refused`);
          asked++;
        }
      }
    }
    m = applyMove(m, move).match;
  }
  assert.ok(asked >= 20, `only ${asked} decisions were asked`);
});

test('the hard and both pro bots take a line that wins in every guess', () => {
  // South's 6000-power Character can attack; north is on no Life with no
  // hand and no Characters, so the attack wins whatever north's deck holds.
  const state = createTestMatchState(
    { leaderCardId: SOUTH_LEADER, character: [{ cardId: 'OP01-018' }], life: 3, hand: 2 },
    { leaderCardId: NORTH_LEADER, life: 0, hand: 0 },
    { activeSeat: 'south', seed: 'lethal' },
  );
  const match: Match = { state };
  const leader = state.players.north.leaderInstanceId;
  for (const level of ['hard', 'pro', 'pro-sampling'] as BotLevel[]) {
    const request = botRequest(match, 'south', level, 'lethal', { budget: { ms: Infinity, steps: 400 } });
    const reply = decide(request);
    const checked = checkDecision(reply.decision, request.moves);
    assert.ok(checked.ok);
    assert.equal(reply.stats.sureWin, true, `${level} found no sure win`);
    assert.equal(checked.command.type, 'declareAttack');
    assert.equal(checked.command.type === 'declareAttack' && checked.command.targetId, leader);
  }
});

test('a searching bot follows its plan only in the position the plan foresaw', () => {
  // Hard and pro search once a turn and follow the chosen line after that; a
  // plan read in any other position would play moves meant for another board.
  // Here the bot first activates south's Leader, whose effect has no rested
  // DON!! to give: the next position differs only in that it was used.
  const state = createTestMatchState(
    { leaderCardId: SOUTH_LEADER, character: [{ cardId: 'OP01-018' }], life: 3, hand: 2 },
    { leaderCardId: NORTH_LEADER, life: 3, hand: 2 },
    { activeSeat: 'south', seed: 'plan' },
  );
  const match: Match = { state };
  const budget = { ms: Infinity, steps: 60 };
  const first = decide(botRequest(match, 'south', 'hard', 'plan', { budget }));
  assert.ok(first.plan && first.plan.length > 0, 'the search left no plan');
  const stale = decide({ ...botRequest(match, 'south', 'hard', 'plan', { budget }), plan: first.plan });
  assert.equal(stale.stats.followedPlan, false, 'a plan for the next position was followed in this one');
  assert.ok(stale.stats.lines > 0);
});

test('a bot is not offered an effect again in the turn it skipped that effect', () => {
  // A hard bot went round "Activate Charlotte Katakuri", "Skip" for ever in a
  // seeded game: the engine offers the activation again after a skip.
  const state = createTestMatchState(
    { leaderCardId: SOUTH_LEADER, character: [{ cardId: 'ST20-001' }], life: 3, hand: 2 },
    { leaderCardId: NORTH_LEADER, life: 3, hand: 2 },
    { activeSeat: 'south', seed: 'skip' },
  );
  let m: Match = { state };
  const katakuri = Object.values(state.cards).find((c) => c.cardId === 'ST20-001')!.instanceId;
  const activates = (moves: Move[]) =>
    moves.flatMap((x) => (x.command.type === 'activateEffect' ? [x.command.sourceInstanceId] : []));
  const memory = new BotMemory();
  const play = (pick: (moves: Move[]) => Move | undefined) => {
    const move = pick(botRequest(m, 'south', 'medium', 'skip', { memory }).moves)!;
    memory.record(m, move.command);
    m = applyMove(m, move.command).match;
  };
  play((moves) => moves.find((x) => x.command.type === 'activateEffect' && x.command.sourceInstanceId === katakuri));
  play((moves) => moves.find((x) => x.command.type === 'resolvePrompt' && x.command.optionId === 'no'));
  assert.ok(activates(legalMoves(m, 'south')).includes(katakuri), 'the engine offers the skipped effect again');
  const offered = activates(botRequest(m, 'south', 'medium', 'skip', { memory }).moves);
  assert.ok(!offered.includes(katakuri), 'the bot is offered the effect it skipped');
  assert.equal(offered.length, 1, "the Leader's effect is still offered");
});

test('a bot is not offered again an activation that changed nothing it can see', () => {
  // A medium bot activated Bird Neptunian (EB04-016) over 150 times in one
  // turn of a seeded game: the engine accepts the activation again and again,
  // never marks the effect used, and after the first only adds another copy
  // of the same flag.
  const state = createTestMatchState(
    { leaderCardId: SOUTH_LEADER, character: [{ cardId: 'EB04-016' }], life: 3, hand: 2 },
    { leaderCardId: NORTH_LEADER, life: 3, hand: 2 },
    { activeSeat: 'south', seed: 'noop' },
  );
  let m: Match = { state };
  const bird = Object.values(state.cards).find((c) => c.cardId === 'EB04-016')!.instanceId;
  const activatesBird = (moves: Move[]) =>
    moves.some((x) => x.command.type === 'activateEffect' && x.command.sourceInstanceId === bird);
  const memory = new BotMemory();
  const activate = () => {
    const move = botRequest(m, 'south', 'medium', 'noop', { memory }).moves.find(
      (x) => x.command.type === 'activateEffect' && x.command.sourceInstanceId === bird,
    );
    assert.ok(move, 'the bot is offered the activation');
    memory.record(m, move.command);
    m = applyMove(m, move.command).match;
  };
  activate();
  activate();
  assert.ok(activatesBird(legalMoves(m, 'south')), 'the engine offers the activation again');
  assert.ok(!activatesBird(botRequest(m, 'south', 'medium', 'noop', { memory }).moves), 'the bot is offered it again');
});

test('a search line does not activate again an effect whose activation changed nothing, and still ends its turn', () => {
  // Pro's search in a seeded game finished no line in a turn holding Bird
  // Neptunian (EB04-016): once its flag is set, the engine accepts its
  // activation again and again, and a balanced line made 199 of them in 200
  // commands without ending its turn. Here both players hold one, and
  // south's flag is already set, so every activation of south's changes nothing.
  const state = createTestMatchState(
    { leaderCardId: SOUTH_LEADER, character: [{ cardId: 'EB04-016' }], life: 3, hand: 2 },
    { leaderCardId: NORTH_LEADER, character: [{ cardId: 'EB04-016' }], life: 3, hand: 2 },
    { activeSeat: 'south', seed: 'noop-line' },
  );
  const bird = Object.values(state.cards).find((c) => c.cardId === 'EB04-016' && c.owner === 'south')!.instanceId;
  const activatesBird = (command: EngineCommand) => command.type === 'activateEffect' && command.sourceInstanceId === bird;
  const match = applyMove({ state }, { type: 'activateEffect', seat: 'south', sourceInstanceId: bird, trigger: 'activateMain' }).match;
  const budget = { ms: Infinity, steps: PRO_SAMPLING.samples * 600 };
  const request = botRequest(match, 'south', 'pro-sampling', 'noop-line', { budget });
  const moves = sensibleMoves(fillHidden(request.view, 'noop-line:0'), 'south', request.moves);
  assert.ok(moves.some((m) => activatesBird(m.command)), 'the activation is a move to weigh');
  const part = searchShare(request.view, moves, 'noop-line', budget, PRO_SAMPLING, undefined, [], [0]);
  assert.ok('rounds' in part && part.plans, 'the position was searched');
  for (const round of part.rounds) {
    part.candidates.forEach((candidate, c) => {
      const first = decisionCommand(candidate, moves);
      const plan = part.plans![round.line]![c]!.map((step) => step.command);
      const activations = [first, ...plan].filter(activatesBird).length;
      assert.ok(activations <= 1, `line ${round.line} after candidate ${c} activated Bird Neptunian ${activations} times`);
      if (first.type !== 'endTurn') assert.equal(plan.at(-1)?.type, 'endTurn', `line ${round.line} after candidate ${c} did not end its turn`);
    });
  }
  // A line going round an activation, south's or north's in the reply,
  // would spend the part's whole share of the steps.
  assert.ok(part.steps < budget.steps / PRO_SAMPLING.samples, `the lines took all ${part.steps} steps`);
});

test("pro's tree lines do not activate again an effect whose activation changed nothing, and still end their turn", () => {
  // In a turn holding Bird Neptunian (EB04-016) with its flag set, the tree's
  // lines went round its activation until the part's steps ran out, and the
  // part finished no line: Pro then chose with no search at all.
  const state = createTestMatchState(
    { leaderCardId: SOUTH_LEADER, character: [{ cardId: 'EB04-016' }], life: 3, hand: 2 },
    { leaderCardId: NORTH_LEADER, character: [{ cardId: 'EB04-016' }], life: 3, hand: 2 },
    { activeSeat: 'south', seed: 'noop-tree' },
  );
  const bird = Object.values(state.cards).find((c) => c.cardId === 'EB04-016' && c.owner === 'south')!.instanceId;
  const activatesBird = (command: EngineCommand) => command.type === 'activateEffect' && command.sourceInstanceId === bird;
  const match = applyMove({ state }, { type: 'activateEffect', seat: 'south', sourceInstanceId: bird, trigger: 'activateMain' }).match;
  const request = botRequest(match, 'south', 'pro', 'noop-tree');
  assert.ok(request.moves.some((m) => activatesBird(m.command)), 'the activation is a move to weigh');
  const part = proSearch(request.view, request.moves, 'noop-tree', request.budget, undefined, [], {}, [0]);
  assert.ok('roots' in part && part.kind === 'turn', 'the turn was searched');
  part.roots.forEach((root, c) => {
    const first = decisionCommand(part.candidates[c]!, request.moves);
    const plan = root.plan.map((step) => step.command);
    assert.ok(root.priors > 0, `candidate ${c}'s sweep did not reach the end of the turn`);
    // A visit is a pass that played the reply too, in which north's Bird is the one going round.
    assert.ok(root.visits > 0, `no pass through candidate ${c} reached its horizon`);
    const activations = [first, ...plan].filter(activatesBird).length;
    assert.ok(activations <= 1, `candidate ${c}'s plan activated Bird Neptunian ${activations} times`);
    if (first.type !== 'endTurn') assert.equal(plan.at(-1)?.type, 'endTurn', `candidate ${c}'s plan did not end its turn`);
  });
});

test('the page refuses a bot answer that is not one of the legal moves', () => {
  const m = createMatch({
    seed: 'refuse',
    firstPlayer: 'south',
    players: { south: buildDeck(SOUTH_LEADER, 'refuse'), north: buildDeck(NORTH_LEADER, 'refuse') },
  });
  const moves: Move[] = legalMoves(m, 'south');
  assert.equal(checkDecision({ moveId: 'endTurn' }, moves).ok, false);
  assert.equal(
    checkDecision({ command: { type: 'resolvePrompt', seat: 'south', promptId: 'no-such-prompt', selectedIds: [] } }, moves).ok,
    false,
  );
  assert.equal(checkDecision({ moveId: moves[0]!.id }, moves).ok, true);
});

test('a bot asks its worker with only the seat view and legal moves, and returns a checked command', async () => {
  const posted: MoveAsk[] = [];
  const worker = standInWorker(posted);
  const m = createMatch({
    seed: 'client',
    firstPlayer: 'north',
    players: { south: buildDeck(SOUTH_LEADER, 'client'), north: buildDeck(NORTH_LEADER, 'client') },
  });
  const bot = createBot('medium', { seed: 'client', createWorker: () => worker });
  const { command } = await bot.choose(m, 'north');
  bot.dispose();
  assert.equal(posted.length, 1);
  assert.deepEqual(Object.keys(posted[0]!.request).sort(), ['budget', 'level', 'moves', 'seed', 'view']);
  for (const id of m.state.players.south.hand) assert.equal(posted[0]!.request.view.state.cards[id]!.cardId, HIDDEN_CARD);
  assert.ok(applyMove(m, command).accepted);
});

// Source: the approved plan splits pro's guesses across workers the page
// starts, and keeps the twin-match rule for the split search: each worker
// gets the same seat view, moves and seed and only its own guesses.
test('pro split across workers sends each the seat view and its own guesses, and chooses the same in twin matches', async () => {
  const { a, b } = twinMatches();
  const budget = { ms: Infinity, steps: 240 };
  const posted: MoveAsk[] = [];
  const fromA = await splitPro(a, 4, budget, posted);
  const fromB = await splitPro(b, 4, budget);
  assert.deepEqual(fromB.command, fromA.command);
  assert.ok(applyMove(a, fromA.command).accepted);
  assert.equal(posted.length, 4);
  const view = seatView(a, 'south');
  for (const { request } of posted) assert.deepEqual(request.view, view);
  // Each of the 12 guesses goes to exactly one worker.
  assert.deepEqual(posted.flatMap(({ request }) => request.guesses ?? []).sort((x, y) => x - y), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
});

// Source: test:bots splits both pro levels as the board splits pro, so the
// games it plays measure the search the board plays (review of the tree search).
test('pro and pro-sampling split across workers still take a line that wins in every guess', async () => {
  // The position of the sure-win test above: an attack on the Leader wins whatever north holds.
  const state = createTestMatchState(
    { leaderCardId: SOUTH_LEADER, character: [{ cardId: 'OP01-018' }], life: 3, hand: 2 },
    { leaderCardId: NORTH_LEADER, life: 0, hand: 0 },
    { activeSeat: 'south', seed: 'lethal' },
  );
  for (const level of ['pro', 'pro-sampling'] as const) {
    const posted: MoveAsk[] = [];
    const { command, stats } = await splitPro({ state }, 3, { ms: Infinity, steps: 400 }, posted, level);
    assert.equal(posted.length, 3, `${level} was not split`);
    assert.equal(stats.sureWin, true, `${level} found no sure win`);
    assert.equal(command.type === 'declareAttack' && command.targetId, state.players.north.leaderInstanceId);
  }
});

// Source: the review of the tree search chose that a move counts as sure only
// when one line wins in every guess. A worker holding one guess sees that
// guess's hidden card, so a win there is a win by a line made for that card.
test("pro does not count a move sure from a worker's own guess when its line loses in another guess", () => {
  // South's Leader attacks a Leader at 0 Life; north's one hidden card stops
  // the attack in the guesses that give it a counter, and only there.
  const state = createTestMatchState(
    { leaderCardId: SOUTH_LEADER, life: 3, hand: 2 },
    { leaderCardId: NORTH_LEADER, life: 0, hand: 1 },
    { activeSeat: 'south', seed: 'lethal' },
  );
  const request = botRequest({ state }, 'south', 'pro', 'same-seed', { budget: { ms: Infinity, steps: 400 } });
  const replies = splitRequest(request, PRO_GUESSES).map(decide);
  const tree = (r: BotReply) => (r.part && 'roots' in r.part ? r.part : null);
  const wonOwn = replies.filter((r) => tree(r)?.roots.some((root) => root.wins.length === tree(r)!.guesses.length));
  assert.ok(wonOwn.length > 0, 'no worker won in its own guess');
  assert.ok(wonOwn.length < replies.length, 'every guess won: the hidden card never stops the attack');
  for (const reply of wonOwn) assert.equal(mergeReplies([reply]).stats.sureWin, false, `guesses ${tree(reply)!.guesses} counted sure`);
  assert.equal(mergeReplies(replies).stats.sureWin, false);
});

// Source: the approved plan asks that a pro search cut short never falls
// back to the balanced style's move. Before, pro weighed nothing until every
// candidate had played through the reply in a whole guess, so a short budget
// played the balanced style's pick, the first candidate. That search is kept
// as pro-sampling.
test('pro-sampling cut short before any line reaches the reply takes the candidate that scored best at the end of its turn', () => {
  // South's third turn in the seeded game the test above plays: there,
  // another candidate scores above the balanced style's pick by the end of the turn.
  const start = createMatch({
    seed: 'levels',
    players: { south: buildDeck(SOUTH_LEADER, 'levels'), north: buildDeck(NORTH_LEADER, 'levels') },
  });
  const game = playOut(start, { seed: 'levels', maxMoves: 160 });
  const match = game.history.slice(0, 12).reduce((m, move) => applyMove(m, move).match, start);
  assert.equal(match.state.activeSeat, 'south');
  const request = botRequest(match, 'south', 'pro-sampling', 'short', { budget: { ms: Infinity, steps: 60 } });
  const moves = sensibleMoves(fillHidden(request.view, 'short:0'), 'south', request.moves);
  const guesses = Array.from({ length: PRO_SAMPLING.samples }, (_, i) => i);
  const part = searchShare(request.view, moves, 'short', request.budget, PRO_SAMPLING, undefined, [], guesses);
  assert.ok('rounds' in part, 'the position was searched');
  const [round] = part.rounds;
  assert.equal(part.rounds.length, 1, 'the budget ran out in the first guess');
  assert.equal(round!.reply.length, 0, 'no line reached the reply');
  assert.ok(round!.own.length > 1, `${round!.own.length} candidates scored`);
  const best = round!.own.reduce((b, s, c) => (s.score > round!.own[b]!.score ? c : b), 0);
  assert.notEqual(best, 0, 'a candidate scored above the balanced pick');
  assert.deepEqual(mergeParts([part], PRO_SAMPLING).decision, part.candidates[best]);
});

/** The position of the test above: south's third turn in the seeded 'levels' game. */
function levelsThirdTurn(): Match {
  const start = createMatch({
    seed: 'levels',
    players: { south: buildDeck(SOUTH_LEADER, 'levels'), north: buildDeck(NORTH_LEADER, 'levels') },
  });
  const game = playOut(start, { seed: 'levels', maxMoves: 160 });
  return game.history.slice(0, 12).reduce((m, move) => applyMove(m, move).match, start);
}

// Source: the same anytime rule, for pro's tree: its first sweep plays every
// root move to the end of the turn, so a search cut short before any pass
// finishes still compares them all.
test('pro cut short before any pass finishes takes the move that scored best at the end of its turn', () => {
  const match = levelsThirdTurn();
  const request = botRequest(match, 'south', 'pro', 'short', { budget: { ms: Infinity, steps: 60 } });
  const moves = sensibleMoves(fillHidden(request.view, 'short:0'), 'south', request.moves);
  const part = proSearch(request.view, moves, 'short', request.budget, undefined, []);
  assert.ok('roots' in part, 'the position was searched');
  assert.equal(part.kind, 'turn');
  assert.ok(part.roots.every((r) => r.visits === 0), 'a pass finished');
  const swept = part.roots.flatMap((r, c) => (r.priors > 0 ? [c] : []));
  assert.ok(swept.length > 1, `${swept.length} moves swept`);
  const best = swept.reduce((b, c) => (part.roots[c]!.prior > part.roots[b]!.prior ? c : b));
  assert.notEqual(best, 0, 'a move scored above the balanced pick');
  assert.deepEqual(mergeTree([part]).decision, part.candidates[best]);
});

// Source: the plan widens DON!! attaches progressively, so a node offers more
// of them only as it is visited more.
test("pro's tree offers a node's DON!! attaches progressively, floor(sqrt(visits)) of them", () => {
  const actions = [
    { id: 'balanced pick', attach: true },
    { id: 'attack', attach: false },
    ...['Leader', 'first Character', 'second Character', 'third Character'].map((id) => ({ id, attach: true })),
    { id: 'end turn', attach: false },
  ];
  const offered = (visits: number) => widen(actions, visits).map((a) => a.id);
  assert.deepEqual(offered(1), ['balanced pick', 'attack', 'Leader', 'end turn']);
  assert.deepEqual(offered(3), ['balanced pick', 'attack', 'Leader', 'end turn']);
  assert.deepEqual(offered(4), ['balanced pick', 'attack', 'Leader', 'first Character', 'end turn']);
  assert.deepEqual(offered(16), actions.map((a) => a.id));
});

/** A seeded game played at random by playOut, up to its `moves`-th move. */
function seededGame(seed: string, southLeader: number, northLeader: number, moves: number) {
  const leaderIds = leaders().map((l) => l.id);
  const start = createMatch({
    seed,
    players: {
      south: buildDeck(leaderIds[southLeader % leaderIds.length]!, seed),
      north: buildDeck(leaderIds[northLeader % leaderIds.length]!, seed),
    },
  });
  const game = playOut(start, { seed, maxMoves: 600 });
  return { history: game.history, match: game.history.slice(0, moves).reduce((m, move) => applyMove(m, move).match, start) };
}

// Source: the plan has pro play the reply with both engine styles before
// ending a turn and mark down lines that lose. In this seeded game north's
// balanced reply to south's turn leaves south playing on, while the
// aggressive reply wins: the balanced reply alone, as pro-sampling plays it,
// would score the line as safe.
test("pro scores the end of its turn by the worse of the two styles' replies", () => {
  const { history, match } = seededGame('reply-10', 10, 73, 90);
  assert.equal(history[89]!.command.type, 'endTurn');
  assert.equal(match.state.activeSeat, 'north');
  const reply = replyValues(match.state, 'south', 2000);
  assert.ok(reply !== 'out-of-budget');
  assert.ok(reply.balanced.value > 0, 'the balanced reply wins for north');
  assert.equal(reply.aggressive?.value, 0, 'the aggressive reply does not win for north');
  assert.equal(reply.kept.value, 0);
});

// The rest of north's turn with both players as the balanced style, in the
// real match, as the engine plays it: whether north wins it.
function northWinsTurn(m: Match): boolean {
  let state = m.state;
  for (let i = 0; i < 300 && state.status !== 'finished' && state.activeSeat === 'north'; i++) {
    const prompt = pendingPrompt(state);
    const actor = prompt ? prompt.seat : state.activeSeat;
    const command: EngineCommand =
      actor === 'judge'
        ? { type: 'judgeResolvePrompt', seat: 'judge', promptId: prompt!.id, note: 'Settled in a test.' }
        : styleCommand(state, actor, BALANCED);
    const next = applyCommand(state, command);
    if (next.accepted) state = next.state;
    else {
      const ended = applyCommand(state, { type: 'endTurn', seat: actor as Seat });
      if (!ended.accepted) break;
      state = ended.state;
    }
  }
  return state.status === 'finished' && state.winner === 'north';
}

// Source: the plan has pro search its counters and blocks in the other
// player's turn by playing that turn out in each guess. Before, it answered
// as the balanced style does in one guess, as pro-sampling still does. In
// this seeded game that answer lets north's attack through, and north wins
// that turn.
test("pro's counter in the other player's turn comes from playing that turn out, and saves a game the balanced answer loses", () => {
  const { match } = seededGame('def-49', 49, 247, 106);
  assert.equal(match.state.activeSeat, 'north');
  const answer = (level: BotLevel, steps: number) => {
    const request = botRequest(match, 'south', level, 'defence', { budget: { ms: Infinity, steps } });
    const reply = decide(request);
    const checked = checkDecision(reply.decision, request.moves);
    assert.ok(checked.ok);
    return { after: applyMove(match, checked.command).match, stats: reply.stats };
  };
  assert.ok(northWinsTurn(answer('pro-sampling', 300).after), "pro-sampling's answer does not lose");
  const pro = answer('pro', 1200);
  assert.ok(pro.stats.lines > 0 && pro.stats.samples > 1, `pro played ${pro.stats.lines} lines in ${pro.stats.samples} guesses`);
  assert.ok(!northWinsTurn(pro.after), "pro's answer loses the game this turn");
});

// Source: the plan has pro compare keeping and redrawing its opening hand by
// playing on two turns in several guesses. Before, it redrew as the balanced
// style does.
test('pro weighs keeping and redrawing its hand by playing both on in several guesses', () => {
  const match = createMatch({
    seed: 'redraw',
    firstPlayer: 'south',
    players: { south: buildDeck(SOUTH_LEADER, 'redraw'), north: buildDeck(NORTH_LEADER, 'redraw') },
  });
  const request = botRequest(match, 'south', 'pro', 'redraw', { budget: { ms: Infinity, steps: 1600 } });
  assert.deepEqual(request.moves.map((m) => m.command.type).sort(), ['keepHand', 'mulligan']);
  const part = proSearch(request.view, request.moves, 'redraw', request.budget, undefined, []);
  assert.ok('roots' in part);
  assert.equal(part.kind, 'redraw');
  assert.ok(part.dealt.length > 1, `${part.dealt.length} guesses dealt`);
  // A guess counts once both choices were played on in it.
  assert.equal(part.roots[0]!.visits, part.roots[1]!.visits);
  assert.ok(part.roots[0]!.visits > 1);
  const means = part.roots.map((r) => r.value / r.visits);
  assert.deepEqual(decide(request).decision, part.candidates[means[1]! > means[0]! ? 1 : 0]);
});

// Review finding on the board's bot workers: restarting a game while pro
// thinks stops its workers, and the ask waiting on them must end rather than
// keep the old game waiting forever.
test('stopping a bot pool ends the asks still waiting on its workers', { timeout: 5000 }, async () => {
  const silent: BotWorker = { postMessage() {}, addEventListener() {}, terminate() {} };
  const pool = new BotPool([silent], 'pro');
  const match = createMatch({
    seed: 'stopped',
    players: { south: buildDeck(SOUTH_LEADER, 'stopped'), north: buildDeck(NORTH_LEADER, 'stopped') },
  });
  const asked = pool.ask([botRequest(match, seatsToMove(match)[0]!, 'pro', 'stopped')]);
  pool.dispose();
  await assert.rejects(asked, /The pro bot failed: its workers were stopped/);
});

// Source: the card-play suggestions part of the coaching plan, whose
// Suggestions panel runs Pro's search for the player's seat from that seat's
// view only; its goal extends the twin-match fairness test to the suggest
// request.
const SUGGEST_BUDGET = { ms: Infinity, steps: 120 };
const suggestRequest = (m: Match, budget = SUGGEST_BUDGET) =>
  botRequest(m, 'south', 'pro', 'same-seed', { budget, memory: new BotMemory() });

/** A suggestion asked of stand-in workers as the game's worker asks the page's, to its last update. */
function askWorkers(m: Match, workers: number): Promise<Suggestions> {
  const asker = new SuggestAsker(Array.from({ length: workers }, () => standInWorker()));
  return new Promise((resolve, reject) => asker.ask(suggestRequest(m), (found, done) => done && resolve(found), reject));
}

test('matches differing only in the opponent hidden cards give the same suggestions, whole and split across workers', async () => {
  const { a, b } = twinMatches();
  const whole = (m: Match) => mergeSuggestions([suggest(suggestRequest(m))]);
  const fromA = whole(a);
  assert.deepEqual(whole(b), fromA);
  assert.equal(fromA.moves.length, Math.min(SUGGESTED_MOVES, legalMoves(a, 'south').length));
  for (const m of fromA.moves) assert.ok(checkDecision(m.decision, legalMoves(a, 'south')).ok);
  const splitA = await askWorkers(a, 3);
  assert.deepEqual(await askWorkers(b, 3), splitA);
  assert.ok(splitA.guesses > 0);
});

test('the top suggestion is the move that wins in every guess, best in each of them', () => {
  // The position of the sure-win test above: an attack on the Leader wins whatever north holds.
  const state = createTestMatchState(
    { leaderCardId: SOUTH_LEADER, character: [{ cardId: 'OP01-018' }], life: 3, hand: 2 },
    { leaderCardId: NORTH_LEADER, life: 0, hand: 0 },
    { activeSeat: 'south', seed: 'lethal' },
  );
  const found = mergeSuggestions([suggest(suggestRequest({ state }, { ms: Infinity, steps: 400 }))]);
  const top = found.moves[0]!;
  assert.equal(top.sure, true);
  const checked = checkDecision(top.decision, legalMoves({ state }, 'south'));
  assert.ok(checked.ok && checked.command.type === 'declareAttack');
  assert.equal(checked.ok && checked.command.type === 'declareAttack' && checked.command.targetId, state.players.north.leaderInstanceId);
  assert.equal(top.bestIn, found.guesses);
});

// Found on the first screenshots of the panel: one Character played into
// slot 1, 2 or 3 filled all three suggested plays.
test('a card played into different slots is one suggested play', () => {
  // One Character in hand, an empty board and DON!! to play it: five slots, one play.
  const state = createTestMatchState(
    { leaderCardId: SOUTH_LEADER, hand: [{ cardId: 'ST01-002' }], activeDon: 2 },
    { leaderCardId: NORTH_LEADER, life: 4, hand: 5 },
    { activeSeat: 'south', seed: 'slots' },
  );
  const moves = legalMoves({ state }, 'south');
  const plays = moves.filter((m) => m.command.type === 'playCard');
  assert.ok(plays.length > 1 && new Set(plays.map((m) => m.command.type === 'playCard' && m.command.instanceId)).size === 1);
  const found = mergeSuggestions([suggest(suggestRequest({ state }, { ms: Infinity, steps: 240 }))], moves);
  const played = found.moves.filter((m) => checkDecision(m.decision, moves).ok && plays.some((p) => 'moveId' in m.decision && p.id === m.decision.moveId));
  assert.equal(played.length, 1);
  assert.equal(found.moves.length, Math.min(SUGGESTED_MOVES, moves.length - plays.length + 1));
});

test("suggestions against a Leader with tournament lists name each guess's deck type", () => {
  // Rocks.D.Xebec, whose lists split into three deck types; nothing of north's is seen yet.
  const rocks = 'OP17-039';
  const state = createTestMatchState(
    { leaderCardId: SOUTH_LEADER, character: [{ cardId: 'OP01-018' }], life: 3, hand: 2 },
    { leaderCardId: rocks, life: 4, hand: 5 },
    { activeSeat: 'south', seed: 'types' },
  );
  const found = mergeSuggestions([suggest(suggestRequest({ state }, { ms: Infinity, steps: 240 }))]);
  assert.ok(found.guesses > 0);
  assert.equal(found.byType.reduce((n, t) => n + t.guesses, 0), found.guesses);
  const types = savedDeckTypes(rocks).length;
  for (const t of found.byType) assert.ok(t.type >= 0 && t.type < types);
});

test('a bot worker stops a suggestion when it is cancelled or asked for a move, and sends nothing more', async () => {
  const { a } = twinMatches();
  const request = suggestRequest(a, { ms: Infinity, steps: 3600 });
  const heard: WorkerReply[] = [];
  const server = new BotServer();
  const post = (reply: WorkerReply) => heard.push(reply);
  server.handle({ id: 1, suggest: request }, post);
  await new Promise((resolve) => setTimeout(resolve, 50));
  // What it found before the cancel may already be on its way; nothing may follow it.
  server.handle({ cancel: 1 }, post);
  const cancelled = heard.length;
  // A suggestion still running would send what it found within this time.
  await new Promise((resolve) => setTimeout(resolve, SUGGEST_UPDATE_MS * 2));
  assert.deepEqual(heard.slice(cancelled).filter((r) => r.id === 1), [], 'the cancelled suggestion went on');
  server.handle({ id: 2, suggest: request }, post);
  await new Promise((resolve) => setTimeout(resolve, 50));
  server.handle({ id: 3, request: botRequest(a, 'south', 'medium', 'move') }, post);
  const asked = heard.length;
  await new Promise((resolve) => setTimeout(resolve, SUGGEST_UPDATE_MS * 2));
  assert.deepEqual(heard.slice(asked).filter((r) => r.id === 2), [], 'the suggestion went on after a move request');
  assert.deepEqual(
    heard.filter((r) => r.id === 3).map((r) => Object.keys(r)),
    [['id', 'reply']],
  );
});

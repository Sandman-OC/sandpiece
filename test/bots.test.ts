// The computer opponents the approved plan asks for: a bot sees only its
// seat's view and legal moves, plays only legal moves, and the hard and pro
// levels take a line that wins in every guess at the hidden cards. The
// captain added the pro level, which must not peek at hidden cards either.
// `npm run test:bots` plays the full benchmarks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestMatchState, type EngineCommand } from '@tcg/op-engine';
import {
  applyMove,
  createMatch,
  legalMoves,
  seatsToMove,
  type Match,
  type Move,
} from '../src/engine/adapter.ts';
import { allCards } from '@tcg/op-cards';
import type { OPCard } from '@tcg/op-types';
import { buildDeck } from '../src/engine/decks.ts';
import { playOut } from '../src/engine/playout.ts';
import { canSee, HIDDEN_CARD, seatView } from '../src/engine/seat-view.ts';
import { decide } from '../src/bots/decide.ts';
import { BotMemory, botRequest, checkDecision } from '../src/bots/host.ts';
import { createBot, type BotWorker } from '../src/bots/client.ts';
import { BotPool } from '../src/bots/pool.ts';
import { decisionCommand } from '../src/bots/policy.ts';
import { fillHidden } from '../src/bots/sample.ts';
import { mergeParts, PRO, searchShare } from '../src/bots/search.ts';
import { sensibleMoves } from '../src/bots/sense.ts';
import { BOT_LEVELS, type BotBudget, type BotLevel } from '../src/bots/protocol.ts';
import type { WorkerReply, WorkerRequest } from '../src/bots/worker.ts';

// Zoro (red) against Crocodile (blue), the adapter tests' starter Leaders.
const SOUTH_LEADER = 'ST01-001';
const NORTH_LEADER = 'ST03-001';
// Small fixed budgets keep the searching levels quick and the same on any computer.
const BUDGET = { ms: Infinity, steps: 16 };

/**
 * Stands in for a browser's Web Worker: each message crosses a structured
 * clone, as postMessage does, and worker.ts's decide answers it.
 */
function standInWorker(posted: WorkerRequest[] = []): BotWorker {
  let listener: ((event: MessageEvent<WorkerReply>) => void) | null = null;
  return {
    postMessage(message) {
      const copy = structuredClone(message);
      posted.push(copy);
      queueMicrotask(() => listener?.({ data: structuredClone({ id: copy.id, reply: decide(copy.request) }) } as MessageEvent<WorkerReply>));
    },
    addEventListener(_type, l) {
      listener = l;
    },
    terminate() {},
  };
}

/** Pro's move with its guesses split across stand-in workers, as the board's page splits them. */
async function splitPro(match: Match, workers: number, budget: BotBudget, posted: WorkerRequest[] = []) {
  const bot = createBot('pro', { seed: 'same-seed', budget, workers, createWorker: () => standInWorker(posted) });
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

test('the hard and pro bots take a line that wins in every guess', () => {
  // South's 6000-power Character can attack; north is on no Life with no
  // hand and no Characters, so the attack wins whatever north's deck holds.
  const state = createTestMatchState(
    { leaderCardId: SOUTH_LEADER, character: [{ cardId: 'OP01-018' }], life: 3, hand: 2 },
    { leaderCardId: NORTH_LEADER, life: 0, hand: 0 },
    { activeSeat: 'south', seed: 'lethal' },
  );
  const match: Match = { state };
  const leader = state.players.north.leaderInstanceId;
  for (const level of ['hard', 'pro'] as BotLevel[]) {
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
  const budget = { ms: Infinity, steps: PRO.samples * 600 };
  const request = botRequest(match, 'south', 'pro', 'noop-line', { budget });
  const moves = sensibleMoves(fillHidden(request.view, 'noop-line:0'), 'south', request.moves);
  assert.ok(moves.some((m) => activatesBird(m.command)), 'the activation is a move to weigh');
  const part = searchShare(request.view, moves, 'noop-line', budget, PRO, undefined, [], [0]);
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
  assert.ok(part.steps < budget.steps / PRO.samples, `the lines took all ${part.steps} steps`);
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
  const posted: WorkerRequest[] = [];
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
  const posted: WorkerRequest[] = [];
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

test('pro split across workers still takes a line that wins in every guess', async () => {
  // The position of the sure-win test above: an attack on the Leader wins whatever north holds.
  const state = createTestMatchState(
    { leaderCardId: SOUTH_LEADER, character: [{ cardId: 'OP01-018' }], life: 3, hand: 2 },
    { leaderCardId: NORTH_LEADER, life: 0, hand: 0 },
    { activeSeat: 'south', seed: 'lethal' },
  );
  const { command, stats } = await splitPro({ state }, 3, { ms: Infinity, steps: 400 });
  assert.equal(stats.sureWin, true);
  assert.equal(command.type === 'declareAttack' && command.targetId, state.players.north.leaderInstanceId);
});

// Source: the approved plan asks that a pro search cut short never falls
// back to the balanced style's move. Before, pro weighed nothing until every
// candidate had played through the reply in a whole guess, so a short budget
// played the balanced style's pick, the first candidate.
test('pro cut short before any line reaches the reply takes the candidate that scored best at the end of its turn', () => {
  // South's third turn in the seeded game the test above plays: there,
  // another candidate scores above the balanced style's pick by the end of the turn.
  const start = createMatch({
    seed: 'levels',
    players: { south: buildDeck(SOUTH_LEADER, 'levels'), north: buildDeck(NORTH_LEADER, 'levels') },
  });
  const game = playOut(start, { seed: 'levels', maxMoves: 160 });
  const match = game.history.slice(0, 12).reduce((m, move) => applyMove(m, move).match, start);
  assert.equal(match.state.activeSeat, 'south');
  const request = botRequest(match, 'south', 'pro', 'short', { budget: { ms: Infinity, steps: 60 } });
  const moves = sensibleMoves(fillHidden(request.view, 'short:0'), 'south', request.moves);
  const guesses = Array.from({ length: PRO.samples }, (_, i) => i);
  const part = searchShare(request.view, moves, 'short', request.budget, PRO, undefined, [], guesses);
  assert.ok('rounds' in part, 'the position was searched');
  const [round] = part.rounds;
  assert.equal(part.rounds.length, 1, 'the budget ran out in the first guess');
  assert.equal(round!.reply.length, 0, 'no line reached the reply');
  assert.ok(round!.own.length > 1, `${round!.own.length} candidates scored`);
  const best = round!.own.reduce((b, s, c) => (s.score > round!.own[b]!.score ? c : b), 0);
  assert.notEqual(best, 0, 'a candidate scored above the balanced pick');
  assert.deepEqual(mergeParts([part], PRO).decision, part.candidates[best]);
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

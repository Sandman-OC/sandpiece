// An audit of the board's first computer over 40 seeded games found five
// poor choices: attacks into stronger cards, counters spent on attacks
// already failing, [Trigger]s skipped, turns ended with a card still
// playable, and blocks declined. The ask was that no level makes them. Each
// test finds such a position in seeded games between the board's ready decks
// and checks every level's choice there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRandomAPI } from '@tcg/engine-core';
import type { EngineCommand } from '@tcg/op-engine';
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
import { botRequest, checkDecision } from '../src/bots/host.ts';
import { BOT_LEVELS } from '../src/bots/protocol.ts';
import { battleHits, powers } from '../src/bots/sense.ts';

const BUDGET = { ms: Infinity, steps: 16 };

const intentOf = (match: Match, seat: Seat) =>
  match.state.promptQueue.find((p) => p.status === 'pending' && p.seat === seat)?.resolutionContext?.intent;

const declines = (command: EngineCommand) =>
  command.type === 'resolvePrompt' && (command.selectedIds ?? []).every((id) => id === 'skip');

/** The first position, over seeded random games, where a seat to move meets the condition. */
function findPosition(found: (match: Match, seat: Seat, moves: Move[]) => boolean): { match: Match; seat: Seat } {
  for (let i = 0; i < 20; i++) {
    const seed = `sense-${i}`;
    let match = createMatch({
      seed,
      firstPlayer: i % 2 === 0 ? 'south' : 'north',
      players: {
        south: deckFor({ kind: 'ready', id: READY_DECKS[i % READY_DECKS.length]!.id }, `${seed}:south`),
        north: deckFor({ kind: 'ready', id: READY_DECKS[(i + 2) % READY_DECKS.length]!.id }, `${seed}:north`),
      },
    });
    const random = createRandomAPI(seed);
    for (let n = 0; n < 3000 && !isFinished(match); n++) {
      if (judgePrompts(match).length > 0) {
        match = settleJudgePrompts(match);
        continue;
      }
      const seat = seatsToMove(match)[0];
      if (!seat) break;
      const moves = legalMoves(match, seat);
      if (found(match, seat, moves)) return { match, seat };
      const result = applyMove(match, pickMove(moves, () => random.random()));
      assert.ok(result.accepted, result.reason ?? undefined);
      match = result.match;
    }
  }
  throw new Error('No seeded game reached the position');
}

function choices(position: { match: Match; seat: Seat }): [string, EngineCommand][] {
  return BOT_LEVELS.map((level) => {
    const request = botRequest(position.match, position.seat, level, 'sense', { budget: BUDGET });
    const checked = checkDecision(decide(request).decision, request.moves);
    assert.ok(checked.ok);
    return [level, checked.command];
  });
}

test('every level activates a [Trigger] it is offered', () => {
  const position = findPosition((match, seat) => intentOf(match, seat) === 'lifeTrigger');
  for (const [level, command] of choices(position)) {
    assert.equal(command.type === 'resolvePrompt' && command.optionId, 'activate', level);
  }
});

test('no level spends a counter on an attack that already fails', () => {
  const position = findPosition(
    (match, seat, moves) =>
      intentOf(match, seat) === 'battleCounter' && battleHits(match.state) === false && moves.some((m) => !declines(m.command)),
  );
  for (const [level, command] of choices(position)) assert.ok(declines(command), `${level} chose ${JSON.stringify(command)}`);
});

test('every level blocks an attack that would hit when it has a [Blocker]', () => {
  const position = findPosition(
    (match, seat, moves) =>
      intentOf(match, seat) === 'battleBlocker' && battleHits(match.state) === true && moves.some((m) => !declines(m.command)),
  );
  for (const [level, command] of choices(position)) assert.ok(!declines(command), `${level} declined`);
});

test('no level attacks into a stronger card or ends its turn with a card it can play', () => {
  const position = findPosition((match, seat, moves) => {
    if (intentOf(match, seat) || !moves.some((m) => m.command.type === 'playCard')) return false;
    const power = powers(match.state);
    return moves.some(
      (m) => m.command.type === 'declareAttack' && power.get(m.command.attackerId)! < power.get(m.command.targetId)!,
    );
  });
  const power = powers(position.match.state);
  for (const [level, command] of choices(position)) {
    assert.notEqual(command.type, 'endTurn', level);
    if (command.type === 'declareAttack') {
      assert.ok(power.get(command.attackerId)! >= power.get(command.targetId)!, `${level} attacked into a stronger card`);
    }
  }
});

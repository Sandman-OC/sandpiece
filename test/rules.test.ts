// The game rules SAND-20 found the adapter breaking, each checked through the
// adapter's legal moves as the board and the computer see them. Rule numbers
// are from the official Comprehensive Rules 1.2.1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestMatchState } from '@tcg/op-engine';
import { applyMove, createMatch, legalMoves, playerView, seatsToMove, type Match, type Move } from '../src/engine/adapter.ts';
import { buildDeck } from '../src/engine/decks.ts';

const SOUTH = 'ST01-001';
const NORTH = 'ST03-001';

// Rule 3-7-6-1: with 5 Characters out, a player may still play a Character
// by trashing one of theirs. SAND-20 found the move missing (seed rules-3,
// turn 12): the engine lists it with no open slot, and the adapter dropped it.
test('a sixth Character can be played by trashing one of the five', () => {
  const chopper = 'ST01-006';
  const state = createTestMatchState(
    { leaderCardId: SOUTH, character: [chopper, chopper, chopper, chopper, chopper], hand: ['ST01-012'], activeDon: 6 },
    { leaderCardId: NORTH },
    { activeSeat: 'south', turnNumber: 3, seed: 'sixth-character' },
  );
  const luffy = state.players.south.hand[0]!;
  const first = state.players.south.characterArea[0]!;
  let m: Match = { state };
  const play = legalMoves(m, 'south').filter((x) => x.command.type === 'playCard' && x.command.instanceId === luffy);
  assert.equal(play.length, 1, 'one move plays the sixth Character');
  m = applyMove(m, play[0]!).match;
  const trashFirst = legalMoves(m, 'south').find(
    (x) => x.command.type === 'resolvePrompt' && x.command.selectedIds?.length === 1 && x.command.selectedIds[0] === first,
  );
  assert.ok(trashFirst, 'the engine asks which Character to trash');
  m = applyMove(m, trashFirst).match;
  const south = m.state.players.south;
  assert.equal(south.characterArea.filter(Boolean).length, 5);
  assert.ok(south.characterArea.includes(luffy));
  assert.ok(south.trash.includes(first));
});

// Rule 5-2-1-6: the redraw is decided "beginning with the player going
// first". SAND-20 found the second player offered it at the same time, and
// the computer deciding first (seed mulligan-order).
test('the player going first decides on a redraw before the other player', () => {
  for (const first of ['south', 'north'] as const) {
    const second = first === 'south' ? 'north' : 'south';
    let m = createMatch({
      seed: 'mulligan-order',
      firstPlayer: first,
      players: { south: buildDeck(SOUTH, 'rules-test'), north: buildDeck(NORTH, 'rules-test') },
    });
    assert.deepEqual(seatsToMove(m), [first]);
    assert.deepEqual(legalMoves(m, second), []);
    const early = applyMove(m, { type: 'keepHand', seat: second });
    assert.equal(early.accepted, false, `${second} may not decide before ${first}`);
    m = applyMove(m, legalMoves(m, first).find((x) => x.command.type === 'mulligan')!).match;
    assert.deepEqual(seatsToMove(m), [second]);
    assert.ok(legalMoves(m, second).some((x) => x.command.type === 'keepHand'));
  }
});

/**
 * North's 5000 Leader attacks South's 5000 Leader, a hit unless South adds
 * power to its Leader (7-1-4-1: the attacker wins a tie). South
 * holds Brook (a 2000 counter) and Nami (1000), and has Chopper, a
 * [Blocker], and Zoro in play.
 */
function attackOnSouth(): { m: Match; brook: string; chopper: string; zoro: string } {
  const state = createTestMatchState(
    { leaderCardId: SOUTH, character: ['ST01-006', 'ST01-013'], hand: ['ST01-011', 'ST01-007'] },
    { leaderCardId: NORTH, activeDon: 1 },
    { activeSeat: 'north', turnNumber: 4, seed: 'battle' },
  );
  const south = state.players.south;
  const [chopper, zoro] = south.characterArea as string[];
  const m: Match = { state };
  const attack = legalMoves(m, 'north').find(
    (x) => x.command.type === 'declareAttack' && x.command.targetId === south.leaderInstanceId,
  )!;
  return { m: applyMove(m, attack).match, brook: south.hand[0]!, chopper: chopper!, zoro: zoro! };
}

const southPrompt = (m: Match): Move[] => legalMoves(m, 'south').filter((x) => x.command.type === 'resolvePrompt');
const picks = (move: Move): string[] => (move.command.type === 'resolvePrompt' ? (move.command.selectedIds ?? []) : []);
const noPick = (m: Match): Move => southPrompt(m).find((x) => picks(x).length === 0)!;

// SAND-20 found the block prompt offering two moves that both decline.
test('the block step offers one way to decline the block', () => {
  const { m, chopper } = attackOnSouth();
  const moves = southPrompt(m);
  const blocks = moves.filter((x) => picks(x).includes(chopper));
  const declines = moves.filter((x) => !blocks.includes(x));
  assert.equal(blocks.length, 1);
  assert.equal(declines.length, 1, declines.map((x) => x.label).join(' | '));
});

// Rule 7-1-3-1-1: a Character counter gives its power to the defender's
// Leader or any 1 of their Characters, not only to the card attacked.
test('a counter can give its power to a Character that is not attacked', () => {
  let { m, brook, zoro } = attackOnSouth();
  m = applyMove(m, noPick(m)).match;
  const counters = southPrompt(m).filter((x) => picks(x)[0] === brook);
  const onZoro = counters.find((x) => x.command.counterTargetId === zoro);
  assert.ok(onZoro, `counter moves: ${counters.map((x) => x.label).join(' | ')}`);
  const zoroPower = () => playerView(m, 'south').players.south.characters.find((c) => c?.instanceId === zoro)!.power;
  assert.equal(zoroPower(), 5000);
  const result = applyMove(m, onZoro);
  assert.ok(result.accepted, result.reason ?? '');
  m = result.match;
  // Brook's 2000 goes to Zoro for this battle; the attacked Leader gets none.
  assert.equal(zoroPower(), 7000);
  assert.equal(m.state.battle!.counterTotal, 0);
  assert.ok(m.state.players.south.trash.includes(brook));
  // No more counters: the battle ends with a hit, as Brook went to Zoro,
  // and Zoro's added power ends with the battle.
  const life = m.state.players.south.life.length;
  m = finishBattle(m);
  assert.equal(m.state.players.south.life.length, life - 1);
  assert.equal(zoroPower(), 5000);
});

// The engine's own behaviour, kept: a counter on the attacked Leader makes
// it 7000 and the 5000 attack fails.
test('a counter on the attacked card adds its power to the battle', () => {
  let { m, brook } = attackOnSouth();
  m = applyMove(m, noPick(m)).match;
  const plain = southPrompt(m).find((x) => picks(x)[0] === brook && x.command.counterTargetId === undefined)!;
  m = applyMove(m, plain).match;
  assert.equal(m.state.battle!.counterTotal, 2000);
  const life = m.state.players.south.life.length;
  m = finishBattle(m);
  assert.equal(m.state.players.south.life.length, life);
});

/** Declines every further choice in the battle until it ends. */
function finishBattle(m: Match): Match {
  for (let i = 0; i < 5 && m.state.battle; i++) {
    const seat = m.state.promptQueue.find((p) => p.status === 'pending')?.seat;
    const moves = seat === 'south' || seat === 'north' ? legalMoves(m, seat) : [];
    const next = moves.find((x) => picks(x).length === 0) ?? moves[0];
    if (!next) break;
    m = applyMove(m, next).match;
  }
  assert.equal(m.state.battle, null);
  return m;
}

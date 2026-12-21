// ST37-001 Monkey.D.Luffy, Leader. What its printed text promises:
// - a deck under it may hold only cards of the Alabasta type;
// - when it attacks, its player draws 2, and at the end of that turn trims
//   their hand down to 7 cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';
import { validateDeck } from '../../../src/engine/decks.ts';

const LEADER = 'ST37-001';
const KAROO = 'ST01-003'; // Alabasta type, no effect
const FRANKY = 'ST01-010'; // Straw Hat Crew only, no effect

function south(engine: OnePieceTestEngine) {
  return engine.getView('south').players.south;
}

function leaderRule(main: string[]) {
  return validateDeck({ leader: LEADER, main }).rules.find((r) => r.kind === 'leader-restrictions');
}

test('ST37-001 lets a deck hold Alabasta cards and refuses any other card', () => {
  assert.equal(leaderRule([KAROO])?.passed, true, 'an Alabasta Character is allowed');
  assert.equal(leaderRule([FRANKY])?.passed, false, 'a Straw Hat Crew card without Alabasta is refused');
});

test('ST37-001 draws 2 when attacking, then trims the hand to 7 at the end of the turn', () => {
  const engine = OnePieceTestEngine.create({ leaderCardId: LEADER, hand: 7, deck: 10 }, {});
  const deckBefore = engine.getState().players.south.deck.length;

  engine.declareAttack(engine.leader('south'), engine.leader('north'), 'south');
  assert.equal(south(engine).hand.length, 9, 'draws 2 when attacking');
  assert.equal(engine.getState().players.south.deck.length, deckBefore - 2);

  engine.endTurn('south');
  const trim = engine.pendingDecision('effectTrashFromHandSelection', 'south');
  const step = trim.steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a hand pick, got ${step?.kind}`);
  const picked = step.candidates.slice(0, 2).map((c) => c.ref.id);
  engine.resolveDecision('effectTrashFromHandSelection', { selectedIds: picked }, 'south');

  assert.equal(south(engine).hand.length, 7, 'two cards are trashed at the end of the turn');
  assert.equal(south(engine).trash.length, 2);
  assert.equal(engine.getState().activeSeat, 'north', 'the turn then passes');
});

test('ST37-001 trashes nothing at the end of the turn when the hand holds 7 or fewer', () => {
  const engine = OnePieceTestEngine.create({ leaderCardId: LEADER, hand: 3, deck: 10 }, {});

  engine.declareAttack(engine.leader('south'), engine.leader('north'), 'south');
  assert.equal(south(engine).hand.length, 5);
  engine.endTurn('south');

  assert.equal(engine.hasPendingChoice('south'), false, 'no hand pick is asked for');
  assert.equal(south(engine).hand.length, 5);
  assert.equal(south(engine).trash.length, 0);
  assert.equal(engine.getState().activeSeat, 'north');
});

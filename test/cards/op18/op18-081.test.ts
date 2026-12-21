// OP18-081 Oars, Character. What its printed text promises:
// - while its player has a Gecko Moria Character, it has Double Attack and Blocker;
// - [Trigger]: its player may play a Thriller Bark Pirates Character card of cost 4
//   or less from their trash, rested.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const OARS = 'OP18-081';
const MORIA = 'OP02-054'; // Gecko Moria, no effect
const FRANKY = 'ST01-010'; // Straw Hat Crew, cost 4, no effect
const LOLA = 'OP06-094'; // Thriller Bark Pirates, cost 4, no effect
const MORIA_COST_6 = 'OP16-105'; // Thriller Bark Pirates, cost 6

function blockerAsked(engine: OnePieceTestEngine): boolean {
  return engine
    .getState()
    .promptQueue.some((p) => p.kind === 'choice' && p.status === 'pending' && p.resolutionContext?.intent === 'battleBlocker');
}

test('OP18-081 deals 2 damage and can block while a Gecko Moria Character is out', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: OARS, playedOnTurn: 0 }, { cardId: MORIA, playedOnTurn: 0 }] },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
  );
  engine.attack(OARS, engine.leader('north'), 'south');
  assert.equal(engine.getView('south').players.north.lifeCount, 2, 'two Life cards taken');

  const defending = OnePieceTestEngine.create(
    { character: [{ cardId: OARS, playedOnTurn: 0 }, { cardId: MORIA, playedOnTurn: 0 }] },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  defending.attack(FRANKY, defending.leader('south'), 'north');
  const block = defending.pendingDecision('battleBlocker', 'south').steps[0];
  assert.equal(block?.kind, 'selectEntity');
  if (block?.kind !== 'selectEntity') return;
  const oars = defending.findCardInZone('south', 'character', OARS);
  assert.ok(block.candidates.some((c) => c.ref.id === oars), 'Oars is offered as a blocker');
});

test('OP18-081 has neither keyword without a Gecko Moria Character', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: OARS, playedOnTurn: 0 }] },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
  );
  engine.attack(OARS, engine.leader('north'), 'south');
  assert.equal(engine.getView('south').players.north.lifeCount, 3, 'one Life card taken');

  const defending = OnePieceTestEngine.create(
    { character: [{ cardId: OARS, playedOnTurn: 0 }] },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  defending.attack(FRANKY, defending.leader('south'), 'north');
  assert.ok(!blockerAsked(defending), 'no blocker choice is offered');
  assert.equal(defending.getView('south').players.south.lifeCount, 3, 'the attack went through to the Leader');
});

test('OP18-081 [Trigger] plays a Thriller Bark Pirates Character of cost 4 or less from trash, rested', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
    { life: [OARS], trash: [LOLA, MORIA_COST_6, FRANKY] },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');

  const pick = engine.pendingDecision('effectPlaySelection', 'north').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const lola = engine.findCardInZone('north', 'trash', LOLA);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [lola], 'only the cost 4 Thriller Bark Pirates card is offered');
  engine.resolveDecision('effectPlaySelection', { selectedIds: [lola] }, 'north');

  const played = engine.getView('north').players.north.characters.find((c) => c?.cardId === LOLA);
  assert.ok(played, 'Lola is on the field');
  assert.equal(played.rested, true, 'played rested');
  assert.equal(engine.getState().capabilityHistory.length, 0);
});

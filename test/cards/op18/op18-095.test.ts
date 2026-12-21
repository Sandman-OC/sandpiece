// OP18-095 I'm Late, I'm Very Late!!, Event. What its printed text promises:
// - [Main] if its player's Leader has the Celestial Dragons type, they look at the top
//   5 cards of their deck, may add a Sleeptids or a Holy Knights of God card among them
//   to hand, and put the rest on the bottom in an order they choose;
// - [Trigger] it runs that [Main] effect.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const EVENT = 'OP18-095';
const GUNKO_LEADER = 'OP18-060'; // Celestial Dragons Leader
const SLEEPTIDS = 'OP18-093'; // Elbaph only, named Sleeptids
const CERBERUS = 'OP18-085'; // Holy Knights of God
const SATURN = 'OP13-083'; // Celestial Dragons and Five Elders, not Holy Knights of God
const KAROO = 'ST01-003';
const FRANKY = 'ST01-010';

const DECK = [SLEEPTIDS, KAROO, CERBERUS, SATURN, FRANKY];

test('OP18-095 lets a Celestial Dragons Leader take a Sleeptids or a Holy Knights of God card from the top 5', () => {
  const engine = OnePieceTestEngine.create({ leaderCardId: GUNKO_LEADER, hand: [EVENT], deck: DECK, activeDon: 1 }, {});
  engine.play(EVENT, 'south');

  const pick = engine.pendingDecision('effectSearchSelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const cardOf = (id: string) => engine.getState().cards[id]!.cardId;
  assert.deepEqual(
    pick.candidates.filter((c) => c.legal).map((c) => cardOf(c.ref.id)),
    [SLEEPTIDS, CERBERUS],
    'Saturn and the untyped cards may not be taken',
  );
  const sleeptids = pick.candidates.find((c) => cardOf(c.ref.id) === SLEEPTIDS)!.ref.id;
  engine.resolveDecision('effectSearchSelection', { selectedIds: [sleeptids] }, 'south');
  assert.deepEqual(engine.getView('south').players.south.hand.map((c) => c.cardId), [SLEEPTIDS]);
});

test('OP18-095 does nothing for a Leader without the Celestial Dragons type', () => {
  const engine = OnePieceTestEngine.create({ hand: [EVENT], deck: DECK, activeDon: 1 }, {});
  engine.play(EVENT, 'south');

  assert.equal(engine.hasPendingChoice('south'), false, 'no cards are looked at');
  const south = engine.getView('south').players.south;
  assert.equal(south.hand.length, 0);
  assert.equal(south.deckCount, 5);
});

test('OP18-095 [Trigger] runs the same search for its owner', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
    { leaderCardId: GUNKO_LEADER, life: [EVENT, KAROO], deck: DECK },
  );
  engine.attack(FRANKY, engine.leader('north'), 'south');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');

  const pick = engine.pendingDecision('effectSearchSelection', 'north').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const cerberus = pick.candidates.find((c) => engine.getState().cards[c.ref.id]!.cardId === CERBERUS)!.ref.id;
  engine.resolveDecision('effectSearchSelection', { selectedIds: [cerberus] }, 'north');
  assert.deepEqual(engine.getView('north').players.north.hand.map((c) => c.cardId), [CERBERUS]);
  assert.equal(engine.getState().capabilityHistory.length, 0);
});

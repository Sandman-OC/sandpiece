// OP18-045 Mr.Prince, Character. What its printed text promises:
// - its name also counts as Sanji;
// - it has 1000 more power for every full group of five Events in its player's trash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const PRINCE = 'OP18-045'; // 4000 base power
const EVENT = 'OP13-077'; // an Event
const KRIEG = 'OP01-066'; // a Character, no effect
const PUDDING = 'OP12-071'; // On Play: look at 4, may add a Sanji or an Event

function powerWithTrash(trash: string[]): number {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: PRINCE, playedOnTurn: 0 }], trash }, {});
  return engine.getView('south').players.south.characters.find((c) => c?.cardId === PRINCE)!.power!;
}

test('OP18-045 gains 1000 power for every 5 Events in the trash, counting only Events', () => {
  assert.equal(powerWithTrash([]), 4000);
  assert.equal(powerWithTrash([...Array(4).fill(EVENT), KRIEG, KRIEG]), 4000, '4 Events and 2 Characters make no group');
  assert.equal(powerWithTrash(Array(5).fill(EVENT)), 5000, '5 Events give +1000');
  assert.equal(powerWithTrash(Array(9).fill(EVENT)), 5000, '9 Events still give +1000');
  assert.equal(powerWithTrash(Array(10).fill(EVENT)), 6000, '10 Events give +2000');
});

test('OP18-045 counts as a Sanji for an effect that looks for one', () => {
  const engine = OnePieceTestEngine.create({ hand: [PUDDING], deck: [PRINCE, KRIEG, KRIEG, KRIEG, KRIEG], activeDon: 5 }, {});
  const south = engine.asSouth();

  south.play(PUDDING);
  const step = south.pendingDecision('effectSearchSelection').steps.find((s) => s.kind === 'selectEntity');
  const offered = step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
  assert.deepEqual(offered, [PRINCE], 'Mr.Prince is the only card that may be taken, as a Sanji');
  south.chooseSearch(PRINCE);

  assert.ok(south.view().players.south.hand.some((c) => c.cardId === PRINCE), 'Mr.Prince was added to hand');
});

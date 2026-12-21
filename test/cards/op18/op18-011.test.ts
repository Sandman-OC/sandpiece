// OP18-011 Nefeltari Vivi, 0 power. What its printed text promises:
// - its player's Characters that have both the Animal and Alabasta types gain
//   +1000 power;
// - during the opponent's turn it has Blocker and +6000 power.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const VIVI = 'OP18-011';
const KAROO = 'ST01-003'; // Animal and Alabasta, 3000 power
const SANJI = 'OP04-007'; // Alabasta without Animal, 3000 power
const MOMOO = 'OP03-035'; // Animal without Alabasta, 4000 power

function powers(engine: OnePieceTestEngine) {
  return Object.fromEntries(
    engine.getView('south').players.south.characters.flatMap((c) => (c ? [[c.cardId, c.power]] : [])),
  );
}

test('OP18-011 gives +1000 power to Characters with both the Animal and Alabasta types', () => {
  const engine = OnePieceTestEngine.create({ character: [VIVI, KAROO, SANJI, MOMOO] }, {});
  assert.deepEqual(powers(engine), { [VIVI]: 0, [KAROO]: 4000, [SANJI]: 3000, [MOMOO]: 4000 });
});

test('OP18-011 has 6000 power and Blocker on the opponent turn', () => {
  const engine = OnePieceTestEngine.create(
    { character: [VIVI, KAROO] },
    {},
    { activeSeat: 'north' },
  );
  assert.equal(powers(engine)[VIVI], 6000);
  assert.equal(powers(engine)[KAROO], 4000, 'the +1000 holds on either turn');

  const vivi = engine.findCardInZone('south', 'character', VIVI);
  const lifeBefore = engine.getView('south').players.south.lifeCount;
  engine.declareAttack(engine.leader('north'), engine.leader('south'), 'north');
  const block = engine.pendingDecision('battleBlocker', 'south').steps[0];
  if (block?.kind !== 'selectEntity') assert.fail(`expected a blocker pick, got ${block?.kind}`);
  assert.deepEqual(
    block.candidates.map((c) => c.ref.id).filter((id) => id !== 'skip'),
    [vivi],
    'Vivi may block; Karoo may not',
  );
  engine.resolveDecision('battleBlocker', { selectedIds: [vivi] }, 'south');
  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, lifeBefore, 'the attack on the Leader was blocked');
  assert.equal(south.characters.find((c) => c?.instanceId === vivi)?.rested, true, 'Vivi blocked and, at 6000 power, survived a 5000 power attack');
});

// OP18-032 Buggy. What its printed text promises: when it is played and when
// it is K.O.d, up to 1 opposing rested Character with 8000 power or less does
// not become active in the opponent's next Refresh Phase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const BUGGY = 'OP18-032';
const KAROO = 'EB02-001'; // 7000 power
const DON_ACCINO = 'EB02-004'; // 10000 power
const MOMOO = 'OP03-035'; // 4000 power

function northRested(engine: OnePieceTestEngine, instanceId: string) {
  return engine.getView('north').players.north.characters.find((c) => c?.instanceId === instanceId)?.rested;
}

test('OP18-032 on play keeps an opposing rested Character with 8000 power or less rested through its next refresh', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [BUGGY], activeDon: 5 },
    { character: [{ cardId: KAROO, rested: true }, { cardId: DON_ACCINO, rested: true }, MOMOO] },
  );
  const karoo = engine.findCardInZone('north', 'character', KAROO);
  const accino = engine.findCardInZone('north', 'character', DON_ACCINO);

  engine.play(BUGGY, 'south');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(
    pick.candidates.map((c) => c.ref.id).filter((id) => id !== 'skip'),
    [karoo],
    'the 10000 power and the active Characters are not offered',
  );
  engine.resolveDecision('effectTargetSelection', { selectedIds: [karoo] }, 'south');

  engine.endTurn('south');
  assert.equal(engine.getView('north').activeSeat, 'north');
  assert.equal(northRested(engine, karoo), true, 'Karoo stays rested');
  assert.equal(northRested(engine, accino), false, 'the other rested Character refreshed');
});

test('OP18-032 on K.O. keeps the opposing attacker rested through its next refresh', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: BUGGY, rested: true }] },
    { character: [KAROO] },
    { activeSeat: 'north' },
  );
  const karoo = engine.findCardInZone('north', 'character', KAROO);
  engine.declareAttack(karoo, engine.findCardInZone('south', 'character', BUGGY), 'north');
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === BUGGY), 'Buggy was K.O.d');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [karoo] }, 'south');

  engine.endTurn('north');
  engine.endTurn('south');
  assert.equal(engine.getView('north').activeSeat, 'north');
  assert.equal(northRested(engine, karoo), true, 'Karoo stays rested');
});

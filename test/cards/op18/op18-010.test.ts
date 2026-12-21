// OP18-010 Tony Tony.Chopper. What its printed text promises: when it is
// K.O.'d, its player may add a Character card with 4000 power or less from
// their trash to hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CHOPPER = 'OP18-010';
const MOMOO = 'OP03-035'; // Character, 4000 power
const COBRA = 'OP13-011'; // Character, 6000 power
const EVENT = 'OP18-018'; // an Event card
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power

test('OP18-010 returns a Character of 4000 power or less from trash to hand when K.O.d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: CHOPPER, rested: true }], trash: [MOMOO, COBRA, EVENT] },
    { character: [MOUNTAIN_GOD] },
    { activeSeat: 'north' },
  );
  const momoo = engine.findCardInZone('south', 'trash', MOMOO);
  engine.declareAttack(
    engine.findCardInZone('north', 'character', MOUNTAIN_GOD),
    engine.findCardInZone('south', 'character', CHOPPER),
    'north',
  );

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a card pick, got ${pick?.kind}`);
  assert.deepEqual(
    pick.candidates.map((c) => c.ref.id),
    [momoo],
    'the 6000 power Character, the Event and the 5000 power Chopper itself are not offered',
  );
  engine.resolveDecision('effectTargetSelection', { selectedIds: [momoo] }, 'south');

  const south = engine.getView('south').players.south;
  assert.ok(south.hand.some((c) => c.instanceId === momoo), 'Momoo is in hand');
  assert.ok(south.trash.some((c) => c.cardId === CHOPPER), 'Chopper is in the trash');
});

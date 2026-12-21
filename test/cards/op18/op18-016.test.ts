// OP18-016 Monkey.D.Luffy, 7000 power. What its printed text promises:
// - Banish;
// - when it is K.O.'d, its player may play an Alabasta type Character card with
//   6000 power or less from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const LUFFY = 'OP18-016';
const COBRA = 'OP13-011'; // Alabasta Character, 6000 power
const SANJI = 'OP04-007'; // Alabasta Character, 3000 power
const BIG_KAROO = 'EB02-001'; // Alabasta Character, 7000 power
const MOMOO = 'OP03-035'; // not Alabasta, 4000 power
const EVENT = 'OP18-018'; // Alabasta Event
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power

test('OP18-016 has Banish: the Life card it takes is trashed', () => {
  const engine = OnePieceTestEngine.create({ character: [LUFFY] }, { life: 4 });
  const north = () => engine.getView('north').players.north;
  const handBefore = north().hand.length;
  engine.declareAttack(engine.findCardInZone('south', 'character', LUFFY), engine.leader('north'), 'south');
  assert.equal(north().lifeCount, 3);
  assert.equal(north().hand.length, handBefore, 'the Life card does not go to hand');
  assert.equal(north().trash.length, 1);
});

test('OP18-016 plays an Alabasta Character of 6000 power or less from hand when K.O.d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: LUFFY, rested: true }], hand: [COBRA, SANJI, BIG_KAROO, MOMOO, EVENT] },
    { character: [{ cardId: MOUNTAIN_GOD, attachedDon: 1 }] },
    { activeSeat: 'north' },
  );
  const cobra = engine.findCardInZone('south', 'hand', COBRA);
  const sanji = engine.findCardInZone('south', 'hand', SANJI);
  engine.declareAttack(
    engine.findCardInZone('north', 'character', MOUNTAIN_GOD),
    engine.findCardInZone('south', 'character', LUFFY),
    'north',
  );
  engine.resolveDecision('battleCounter', { selectedIds: [] }, 'south');

  const pick = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a card pick, got ${pick?.kind}`);
  assert.deepEqual(
    new Set(pick.candidates.map((c) => c.ref.id).filter((id) => id !== 'skip')),
    new Set([cobra, sanji]),
    'the 7000 power Karoo, the non-Alabasta Momoo and the Event are not offered',
  );
  engine.resolveDecision('effectPlaySelection', { selectedIds: [cobra] }, 'south');

  const south = engine.getView('south').players.south;
  assert.ok(south.trash.some((c) => c.cardId === LUFFY), 'Luffy was K.O.d');
  assert.ok(south.characters.some((c) => c?.instanceId === cobra), 'Cobra was played');
});

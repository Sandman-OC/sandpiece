// OP18-026 Sanji. What its printed text promises: when one of its player's
// Straw Hat Crew type Characters would be removed from the field by an opposing
// effect, its player may trash this Sanji instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const SANJI = 'OP18-026';
const USOPP = 'OP02-028'; // Straw Hat Crew, 5000 power
const MOMOO = 'OP03-035'; // not Straw Hat Crew, 4000 power
const KO_EVENT = 'OP06-019'; // K.O.s an opposing Character with 5000 power or less, cost 3

test('OP18-026 is trashed instead of a Straw Hat Crew Character an opposing effect would K.O.', () => {
  const engine = OnePieceTestEngine.create(
    { character: [SANJI, USOPP, MOMOO] },
    { hand: [KO_EVENT, KO_EVENT], activeDon: 6 },
    { activeSeat: 'north' },
  );
  const usopp = engine.findCardInZone('south', 'character', USOPP);
  const momoo = engine.findCardInZone('south', 'character', MOMOO);
  const south = () => engine.getView('south').players.south;

  engine.play(KO_EVENT, 'north');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [momoo] }, 'north');
  assert.equal(engine.hasPendingChoice('south'), false, 'no replacement for Momoo');
  assert.ok(south().trash.some((c) => c.instanceId === momoo));

  engine.play(KO_EVENT, 'north');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [usopp] }, 'north');
  engine.resolveDecision('effectKoReplacement', { optionId: 'yes' }, 'south');
  assert.ok(south().characters.some((c) => c?.instanceId === usopp), 'Usopp stays');
  assert.ok(south().trash.some((c) => c.cardId === SANJI), 'Sanji was trashed instead');
});

test('OP18-026 declined lets the Straw Hat Crew Character be K.O.d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [SANJI, USOPP] },
    { hand: [KO_EVENT], activeDon: 3 },
    { activeSeat: 'north' },
  );
  const usopp = engine.findCardInZone('south', 'character', USOPP);
  engine.play(KO_EVENT, 'north');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [usopp] }, 'north');
  engine.resolveDecision('effectKoReplacement', { optionId: 'no' }, 'south');
  const south = engine.getView('south').players.south;
  assert.ok(south.trash.some((c) => c.instanceId === usopp));
  assert.ok(south.characters.some((c) => c?.cardId === SANJI));
});

// OP18-012 Pincers. What its printed text promises: when it attacks, up to 1
// of its player's Characters with both the Animal and Alabasta types gains
// +1000 power for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const PINCERS = 'OP18-012';
const KAROO = 'ST01-003'; // Animal and Alabasta, 3000 power
const SANJI = 'OP04-007'; // Alabasta without Animal
const MOMOO = 'OP03-035'; // Animal without Alabasta

test('OP18-012 gives +1000 power to one Animal and Alabasta Character when it attacks', () => {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: PINCERS, attachedDon: 5 }, KAROO, SANJI, MOMOO] }, {});
  const pincers = engine.findCardInZone('south', 'character', PINCERS);
  const karoo = engine.findCardInZone('south', 'character', KAROO);

  engine.declareAttack(pincers, engine.leader('north'), 'south');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(
    new Set(pick.candidates.map((c) => c.ref.id)),
    new Set([pincers, karoo]),
    'Sanji (no Animal type) and Momoo (no Alabasta type) are not offered',
  );
  engine.resolveDecision('effectTargetSelection', { selectedIds: [karoo] }, 'south');

  const karooPower = () => engine.getView('south').players.south.characters.find((c) => c?.instanceId === karoo)?.power;
  assert.equal(karooPower(), 4000);
  engine.endTurn('south');
  assert.equal(karooPower(), 3000, 'the bonus ends with the turn');
});

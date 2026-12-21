// OP18-086 Goldberg, Character. What its printed text promises:
// - its cost counts 12 higher;
// - [On K.O.] it K.O.s up to one opposing Character of cost 4 or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const GOLDBERG = 'OP18-086';
const FRANKY = 'ST01-010'; // cost 4, no effect
const GARP = 'ST08-010'; // cost 5, no effect
const URASHIMA = 'OP01-092'; // cost 7, 9000 power, no effect

test('OP18-086 counts as cost 15 on the field', () => {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: GOLDBERG, playedOnTurn: 0 }] }, {});
  const goldberg = engine.getView('south').players.south.characters.find((c) => c?.cardId === GOLDBERG);
  assert.equal(goldberg?.cost, 15, 'printed cost 3 plus 12');
});

test('OP18-086 K.O.s an opposing Character of cost 4 or less when it is K.O.d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: GOLDBERG, playedOnTurn: 0, rested: true }] },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }, { cardId: FRANKY, playedOnTurn: 0 }, { cardId: GARP, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.attack(URASHIMA, engine.findCardInZone('south', 'character', GOLDBERG), 'north');

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const franky = engine.findCardInZone('north', 'character', FRANKY);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [franky], 'the cost 5 Garp and cost 7 Urashima are not offered');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [franky] }, 'south');

  const north = engine.getView('south').players.north;
  assert.ok(north.trash.some((c) => c.cardId === FRANKY), 'Franky was K.O.d');
  assert.ok(north.characters.some((c) => c?.cardId === GARP), 'Garp stays');
  assert.equal(engine.getState().capabilityHistory.length, 0);
});

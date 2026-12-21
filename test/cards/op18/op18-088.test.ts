// OP18-088 Saint Sommers, Character. What its printed text promises:
// - played on its player's turn with 6 or more DON!! on their field, it K.O.s up to
//   one opposing Character of base cost 4 or less;
// - [On K.O.] its player may trash two cards from hand to play it again from the trash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const SOMMERS = 'OP18-088';
const GUNKO_LEADER = 'OP18-060'; // Celestial Dragons Leader
const PENTAGRAM = 'OP18-097'; // Stage: Holy Knights of God cards cost 1 less with that Leader
const FRANKY = 'ST01-010'; // cost 4, no effect
const GARP = 'ST08-010'; // cost 5, no effect
const KAROO = 'ST01-003';
const VIVI = 'ST01-009';
const URASHIMA = 'OP01-092'; // cost 7, 9000 power, no effect

test('OP18-088 K.O.s an opposing Character of base cost 4 or less with 6 DON!! on the field', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [SOMMERS], activeDon: 6 },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }, { cardId: GARP, playedOnTurn: 0 }] },
  );
  engine.play(SOMMERS, 'south');

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const franky = engine.findCardInZone('north', 'character', FRANKY);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [franky], 'the cost 5 Garp is not offered');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [franky] }, 'south');
  assert.ok(engine.getView('south').players.north.trash.some((c) => c.cardId === FRANKY));
});

test('OP18-088 K.O.s nothing with only 5 DON!! on the field', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: GUNKO_LEADER, stage: PENTAGRAM, hand: [SOMMERS], activeDon: 5 },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }] },
  );
  engine.play(SOMMERS, 'south');

  const south = engine.getView('south').players.south;
  assert.ok(south.characters.some((c) => c?.cardId === SOMMERS), 'played for 5 thanks to the Stage');
  assert.equal(south.activeDon + south.restedDon, 5);
  assert.equal(engine.hasPendingChoice('south'), false, 'no K.O. is offered');
  assert.ok(engine.getView('south').players.north.characters.some((c) => c?.cardId === FRANKY));
});

test('OP18-088 comes back from the trash after its player trashes two hand cards', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: SOMMERS, playedOnTurn: 0, rested: true }], hand: [KAROO, VIVI] },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.attack(URASHIMA, engine.findCardInZone('south', 'character', SOMMERS), 'north');
  engine.resolveDecision('battleCounter', { selectedIds: [] }, 'south');
  engine.resolveDecision('effectOptional', { optionId: 'yes' }, 'south');

  const south = engine.getView('south').players.south;
  assert.ok(south.characters.some((c) => c?.cardId === SOMMERS), 'Sommers is back on the field');
  assert.equal(south.hand.length, 0, 'both hand cards were paid');
  assert.deepEqual(south.trash.map((c) => c.cardId).sort(), [KAROO, VIVI].sort());
  assert.equal(engine.getState().capabilityHistory.length, 0);
});

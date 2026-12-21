// OP18-083 Saint Killingham, Character. What its printed text promises:
// - played on its player's turn, it may play a Sleeptids from their trash;
// - [On K.O.] its player may trash two cards from hand to play it again from the trash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const KILLINGHAM = 'OP18-083';
const SLEEPTIDS = 'OP18-093';
const KAROO = 'ST01-003'; // cost 1, no effect
const VIVI = 'ST01-009';
const ROBIN = 'ST01-008';
const URASHIMA = 'OP01-092'; // cost 7, 9000 power, no effect

test('OP18-083 plays only a Sleeptids from the trash when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [KILLINGHAM], trash: [SLEEPTIDS, KAROO], activeDon: 5 }, {});
  engine.play(KILLINGHAM, 'south');

  const pick = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const sleeptids = engine.findCardInZone('south', 'trash', SLEEPTIDS);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [sleeptids], 'the cost 1 Karoo is not offered');
  engine.resolveDecision('effectPlaySelection', { selectedIds: [sleeptids] }, 'south');

  const south = engine.getView('south').players.south;
  assert.ok(south.characters.some((c) => c?.cardId === SLEEPTIDS), 'Sleeptids is on the field');
  assert.ok(south.trash.some((c) => c.cardId === KAROO), 'Karoo stays in the trash');
});

test('OP18-083 comes back from the trash after two hand cards are trashed, and on the opposing turn plays no Sleeptids', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: KILLINGHAM, playedOnTurn: 0, rested: true }], hand: [KAROO, VIVI, ROBIN], trash: [SLEEPTIDS] },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.attack(URASHIMA, engine.findCardInZone('south', 'character', KILLINGHAM), 'north');
  engine.resolveDecision('battleCounter', { selectedIds: [] }, 'south');
  engine.resolveDecision('effectOptional', { optionId: 'yes' }, 'south');

  const payment = engine.pendingDecision('effectCostTrashFromHand', 'south').steps[0];
  assert.equal(payment?.kind, 'payCost');
  if (payment?.kind !== 'payCost') return;
  assert.equal(payment.min, 2, 'two hand cards are asked for');
  assert.equal(payment.max, 2);
  engine.resolveDecision(
    'effectCostTrashFromHand',
    { selectedIds: [engine.findCardInZone('south', 'hand', KAROO), engine.findCardInZone('south', 'hand', VIVI)] },
    'south',
  );

  const south = engine.getView('south').players.south;
  assert.ok(south.characters.some((c) => c?.cardId === KILLINGHAM), 'Killingham is back on the field');
  assert.deepEqual(south.hand.map((c) => c.cardId), [ROBIN]);
  assert.ok(south.trash.some((c) => c.cardId === SLEEPTIDS), 'its play effect only works on its own turn');
  assert.equal(engine.hasPendingChoice('south'), false);
  assert.equal(engine.getState().capabilityHistory.length, 0);
});

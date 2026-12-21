// OP18-084 Saint Gunko, Character. What its printed text promises:
// - when played, its player looks at the top 4 cards of their deck, may add a Holy
//   Knights of God card among them to hand, and trashes the others;
// - as an Activate: Main, its player may rest 4 DON!! to play a Holy Knights of God
//   Character card of cost 6 or less from their trash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const GUNKO = 'OP18-084';
const CERBERUS = 'OP18-085'; // Holy Knights of God, cost 1
const SOMMERS = 'OP18-088'; // Holy Knights of God, cost 6
const SHAMROCK = 'OP18-119'; // Holy Knights of God, cost 8
const KAROO = 'ST01-003'; // cost 1, no type match
const VIVI = 'ST01-009';
const FRANKY = 'ST01-010';

test('OP18-084 adds a Holy Knights of God card from the top 4 and trashes the rest', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [GUNKO], deck: [CERBERUS, KAROO, SHAMROCK, VIVI, FRANKY], activeDon: 1 },
    {},
  );
  engine.play(GUNKO, 'south');

  const pick = engine.pendingDecision('effectSearchSelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const cardOf = (id: string) => engine.getState().cards[id]!.cardId;
  assert.deepEqual(pick.candidates.map((c) => cardOf(c.ref.id)), [CERBERUS, KAROO, SHAMROCK, VIVI], 'the top 4 are shown');
  assert.deepEqual(
    pick.candidates.filter((c) => c.legal).map((c) => cardOf(c.ref.id)),
    [CERBERUS, SHAMROCK],
    'only Holy Knights of God cards may be taken',
  );
  const karoo = pick.candidates.find((c) => cardOf(c.ref.id) === KAROO)!.ref.id;
  const refused = engine.expectFailure({
    type: 'resolvePrompt',
    seat: 'south',
    promptId: engine.pendingDecision('effectSearchSelection', 'south').id,
    selectedIds: [karoo],
  });
  assert.equal(refused.accepted, false, 'a card without the type is refused');

  const shamrock = pick.candidates.find((c) => cardOf(c.ref.id) === SHAMROCK)!.ref.id;
  engine.resolveDecision('effectSearchSelection', { selectedIds: [shamrock] }, 'south');

  const south = engine.getView('south').players.south;
  assert.deepEqual(south.hand.map((c) => c.cardId), [SHAMROCK]);
  assert.deepEqual(south.trash.map((c) => c.cardId).sort(), [CERBERUS, KAROO, VIVI].sort(), 'the other three are trashed');
  assert.equal(south.deckCount, 1, 'the fifth card stays in the deck');
});

test('OP18-084 rests 4 DON!! to play a Holy Knights of God Character of cost 6 or less from the trash', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: GUNKO, playedOnTurn: 0 }], trash: [CERBERUS, SOMMERS, SHAMROCK, KAROO], activeDon: 4 },
    {},
  );
  engine.activateMain(GUNKO, 'south');
  engine.resolveDecision('effectOptional', { optionId: 'yes' }, 'south');

  assert.deepEqual(
    { active: engine.getView('south').players.south.activeDon, rested: engine.getView('south').players.south.restedDon },
    { active: 0, rested: 4 },
    'four DON!! rested',
  );
  const pick = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const cerberus = engine.findCardInZone('south', 'trash', CERBERUS);
  const sommers = engine.findCardInZone('south', 'trash', SOMMERS);
  assert.deepEqual(
    new Set(pick.candidates.map((c) => c.ref.id)),
    new Set([cerberus, sommers]),
    'the cost 8 Shamrock and the untyped Karoo are not offered',
  );
  engine.resolveDecision('effectPlaySelection', { selectedIds: [cerberus] }, 'south');
  assert.ok(engine.getView('south').players.south.characters.some((c) => c?.cardId === CERBERUS));
  assert.equal(engine.getState().capabilityHistory.length, 0);
});

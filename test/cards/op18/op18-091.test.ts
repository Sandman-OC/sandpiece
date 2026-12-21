// OP18-091 Brogy, Character. What its printed text promises:
// - its cost counts 12 higher;
// - when it attacks, its player may trash a card from hand to add a Character card of
//   cost 2 or less from their trash to hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const BROGY = 'OP18-091';
const KAROO = 'ST01-003'; // Character, cost 1
const VIVI = 'ST01-009'; // Character, cost 2
const ROBIN = 'ST01-008'; // Character, cost 3
const EVENT = 'OP18-094'; // Event, cost 1

test('OP18-091 trades a hand card for a Character of cost 2 or less from the trash when attacking', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: BROGY, playedOnTurn: 0 }], hand: [KAROO], trash: [VIVI, ROBIN, EVENT] },
    {},
  );
  assert.equal(engine.getView('south').players.south.characters.find((c) => c?.cardId === BROGY)?.cost, 16);

  engine.attack(BROGY, engine.leader('north'), 'south');
  engine.resolveDecision('effectOptional', { optionId: 'yes' }, 'south');

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const offered = pick.candidates.map((c) => engine.getState().cards[c.ref.id]!.cardId);
  assert.deepEqual(new Set(offered), new Set([VIVI, KAROO]), 'cost 3 Robin and the Event are not offered');
  const vivi = engine.findCardInZone('south', 'trash', VIVI);
  engine.resolveDecision('effectTargetSelection', { selectedIds: [vivi] }, 'south');

  const south = engine.getView('south').players.south;
  assert.deepEqual(south.hand.map((c) => c.cardId), [VIVI]);
  assert.ok(south.trash.some((c) => c.cardId === KAROO), 'Karoo was paid from hand');
  assert.equal(engine.getState().capabilityHistory.length, 0);
});

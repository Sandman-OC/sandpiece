// OP18-089 Dorry, Character. What its printed text promises:
// - its cost counts 12 higher;
// - when played, its player may trash a card from hand to make the opponent trash one
//   card from their own hand, of the opponent's choosing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const DORRY = 'OP18-089';
const KAROO = 'ST01-003';
const VIVI = 'ST01-009';
const FRANKY = 'ST01-010';

test('OP18-089 counts as cost 16 and trades a hand card for one of the opponent\'s', () => {
  const engine = OnePieceTestEngine.create({ hand: [DORRY, KAROO], activeDon: 4 }, { hand: [VIVI, FRANKY] });
  engine.play(DORRY, 'south');
  engine.resolveDecision('effectOptional', { optionId: 'yes' }, 'south');

  const southView = engine.getView('south').players.south;
  assert.equal(southView.characters.find((c) => c?.cardId === DORRY)?.cost, 16, 'printed cost 4 plus 12');
  assert.deepEqual(southView.trash.map((c) => c.cardId), [KAROO], 'Karoo paid from hand');

  const pick = engine.pendingDecision('effectTrashFromHandSelection', 'north').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  assert.equal(pick.max, 1, 'one card');
  const franky = engine.findCardInZone('north', 'hand', FRANKY);
  engine.resolveDecision('effectTrashFromHandSelection', { selectedIds: [franky] }, 'north');

  const north = engine.getView('north').players.north;
  assert.deepEqual(north.hand.map((c) => c.cardId), [VIVI]);
  assert.deepEqual(north.trash.map((c) => c.cardId), [FRANKY], 'the opponent chose which card to trash');
  assert.equal(engine.getState().capabilityHistory.length, 0);
});

test('OP18-089 leaves the opponent\'s hand alone when its player declines to pay', () => {
  const engine = OnePieceTestEngine.create({ hand: [DORRY, KAROO], activeDon: 4 }, { hand: [VIVI, FRANKY] });
  engine.play(DORRY, 'south');
  engine.resolveDecision('effectOptional', { optionId: 'no' }, 'south');

  assert.deepEqual(engine.getView('south').players.south.hand.map((c) => c.cardId), [KAROO]);
  assert.equal(engine.getView('north').players.north.hand.length, 2);
});

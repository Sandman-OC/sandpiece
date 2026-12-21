// ST37-013 Nefeltari Vivi & Karoo, Character. What its printed text promises:
// - when K.O.d, its player may play a Character card of cost 5 or less from hand;
// - once per turn, as an Activate: Main, they may trash a card from hand to give
//   one rested DON!! to their Leader or a Character; then, if the opponent holds
//   5 or more cards, the opponent trashes one of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const VIVI_KAROO = 'ST37-013';
const ROBIN = 'ST01-008'; // cost 3 Character, no effect
const ZORO = 'ST14-013'; // cost 6 Character, no effect

function activate(engine: OnePieceTestEngine, source: string) {
  engine.activateMain(source, 'south');
  engine.acceptLeadingOptional('south');
  const payment = engine.pendingDecision('effectCostTrashFromHand', 'south');
  const step = payment.steps[0];
  if (step?.kind !== 'payCost') assert.fail(`expected a cost payment, got ${step?.kind}`);
  engine.exec({ type: 'resolvePrompt', seat: 'south', promptId: payment.id, selectedIds: [step.candidates[0]!.ref.id] });
  engine.chooseAmount(1, 'south');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [engine.leader('south')] }, 'south');
}

test('ST37-013 trashes a card to give a rested DON!! to the Leader, and the opponent with 5 cards trashes 1', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: VIVI_KAROO, playedOnTurn: 0 }], hand: 3, restedDon: 2 },
    { hand: 5 },
  );
  const viviKaroo = engine.findCardInZone('south', 'character', VIVI_KAROO);

  activate(engine, viviKaroo);
  const south = engine.getView('south').players.south;
  assert.equal(south.trash.length, 1, 'one card trashed from hand');
  assert.equal(south.leader.attachedDon, 1, 'the Leader gets a DON!!');
  assert.equal(south.restedDon, 1, 'the DON!! came from the rested ones');

  const discard = engine.pendingDecision('effectTrashFromHandSelection', 'north').steps[0];
  if (discard?.kind !== 'selectEntity') assert.fail(`expected north to pick, got ${discard?.kind}`);
  engine.resolveDecision('effectTrashFromHandSelection', { selectedIds: [discard.candidates[0]!.ref.id] }, 'north');
  assert.equal(engine.getView('north').players.north.hand.length, 4, 'the opponent trashes 1 of their 5 cards');

  const again = engine.expectFailure({ type: 'activateEffect', seat: 'south', sourceInstanceId: viviKaroo, trigger: 'activateMain' });
  assert.equal(again.accepted, false, 'a second activation in the same turn is refused');
});

test('ST37-013 leaves an opponent holding 4 cards alone', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: VIVI_KAROO, playedOnTurn: 0 }], hand: 2, restedDon: 1 },
    { hand: 4 },
  );

  activate(engine, engine.findCardInZone('south', 'character', VIVI_KAROO));

  assert.equal(engine.hasPendingChoice('north'), false);
  assert.equal(engine.getView('north').players.north.hand.length, 4);
  assert.equal(engine.getView('south').players.south.leader.attachedDon, 1);
});

test('ST37-013 plays a Character of cost 5 or less from hand when K.O.d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: VIVI_KAROO, playedOnTurn: 0, rested: true }], hand: [ROBIN, ZORO] },
    { activeDon: 2 },
  );
  const viviKaroo = engine.findCardInZone('south', 'character', VIVI_KAROO);
  const robin = engine.findCardInZone('south', 'hand', ROBIN);

  engine.endTurn('south');
  engine.asNorth().attack(engine.leader('north'), viviKaroo);
  engine.asSouth().chooseCounter();

  assert.ok(engine.getView('south').players.south.trash.some((c) => c.instanceId === viviKaroo), 'Vivi & Karoo is K.O.d');
  const pick = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a play pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [robin], 'the cost 6 Character is not offered');
  engine.asSouth().choosePlay(ROBIN);

  assert.ok(engine.getView('south').players.south.characters.some((c) => c?.instanceId === robin), 'Robin is played');
});

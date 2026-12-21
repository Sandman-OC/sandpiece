// OP18-009 Super Spot-Billed Duck Troops. What its printed text promises:
// - Rush;
// - as an Activate: Main, its player may trash it; then, if they have 9 or more
//   DON!! cards on their field, they may play a Karoo from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const DUCKS = 'OP18-009';
const KAROO = 'ST01-003'; // Karoo, cost 1, no effect
const BIG_KAROO = 'EB02-001'; // Karoo, cost 5, no effect
const MOMOO = 'OP03-035'; // not a Karoo

test('OP18-009 attacks the turn it is played', () => {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: DUCKS, playedOnTurn: 1 }] }, {});
  const lifeBefore = engine.getView('south').players.north.lifeCount;
  engine.declareAttack(engine.findCardInZone('south', 'character', DUCKS), engine.leader('north'), 'south');
  assert.equal(engine.getView('south').players.north.lifeCount, lifeBefore - 1);
});

test('OP18-009 trashes itself with 9 DON!! on the field to play a Karoo from hand for free', () => {
  const engine = OnePieceTestEngine.create(
    { character: [DUCKS], hand: [KAROO, BIG_KAROO, MOMOO], activeDon: 9 },
    {},
  );
  const big = engine.findCardInZone('south', 'hand', BIG_KAROO);
  const momoo = engine.findCardInZone('south', 'hand', MOMOO);

  engine.activateMain(engine.findCardInZone('south', 'character', DUCKS), 'south');
  engine.acceptLeadingOptional('south');
  const pick = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a card pick, got ${pick?.kind}`);
  const offered = pick.candidates.map((c) => c.ref.id);
  assert.ok(offered.includes(big), 'a Karoo is offered');
  assert.ok(!offered.includes(momoo), 'a card of another name is not');
  engine.resolveDecision('effectPlaySelection', { selectedIds: [big] }, 'south');

  const south = engine.getView('south').players.south;
  assert.ok(south.trash.some((c) => c.cardId === DUCKS), 'the Duck Troops were trashed');
  assert.ok(south.characters.some((c) => c?.instanceId === big), 'the cost 5 Karoo is on the field');
  assert.equal(south.activeDon, 9, 'playing it cost no DON!!');
});

test('OP18-009 plays nothing with 8 DON!! on the field, though it is still trashed', () => {
  const engine = OnePieceTestEngine.create({ character: [DUCKS], hand: [KAROO], activeDon: 8 }, {});
  engine.activateMain(engine.findCardInZone('south', 'character', DUCKS), 'south');
  engine.acceptLeadingOptional('south');
  const south = engine.getView('south').players.south;
  assert.ok(south.trash.some((c) => c.cardId === DUCKS));
  assert.ok(south.hand.some((c) => c.cardId === KAROO), 'Karoo stays in hand');
  assert.equal(engine.hasPendingChoice('south'), false);
});

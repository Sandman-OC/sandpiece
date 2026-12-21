// OP18-017 Roronoa Zoro. What its printed text promises:
// - once per turn, when one of its player's Alabasta type Characters would be
//   removed from the field by an opposing effect, its player may give their
//   Leader -2000 power for the turn instead;
// - when it attacks, up to 1 of its player's Alabasta type Characters gains
//   Rush for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const ZORO = 'OP18-017';
const SANJI = 'OP04-007'; // Alabasta, 3000 power
const COBRA = 'OP13-011'; // Alabasta, 6000 power
const MOMOO = 'OP03-035'; // not Alabasta, 4000 power
const KO_EVENT = 'OP06-019'; // K.O.s an opposing Character with 5000 power or less, cost 3

test('OP18-017 lets its Leader take -2000 power instead of an Alabasta Character leaving, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    { character: [ZORO, SANJI, MOMOO] },
    { hand: [KO_EVENT, KO_EVENT, KO_EVENT], activeDon: 9 },
    { activeSeat: 'north' },
  );
  const sanji = engine.findCardInZone('south', 'character', SANJI);
  const momoo = engine.findCardInZone('south', 'character', MOMOO);
  const southLeaderPower = () => engine.getView('south').players.south.leader.power;
  const koWithEvent = (target: string) => {
    engine.play(KO_EVENT, 'north');
    engine.resolveDecision('effectTargetSelection', { selectedIds: [target] }, 'north');
  };

  koWithEvent(momoo);
  assert.equal(engine.hasPendingChoice('south'), false, 'no replacement for a Character without the Alabasta type');
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.instanceId === momoo));

  koWithEvent(sanji);
  engine.resolveDecision('effectKoReplacement', { optionId: 'yes' }, 'south');
  assert.ok(engine.getView('south').players.south.characters.some((c) => c?.instanceId === sanji), 'Sanji stays');
  assert.equal(southLeaderPower(), 3000, 'the Leader has -2000 power instead');

  koWithEvent(sanji);
  assert.equal(engine.hasPendingChoice('south'), false, 'no second replacement this turn');
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.instanceId === sanji), 'Sanji is K.O.d');
  assert.equal(southLeaderPower(), 3000);
});

test('OP18-017 gives Rush to an Alabasta Character when it attacks', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: ZORO, attachedDon: 1 }, { cardId: COBRA, playedOnTurn: 1 }, { cardId: MOMOO, playedOnTurn: 1 }] },
    {},
  );
  const cobra = engine.findCardInZone('south', 'character', COBRA);
  const momoo = engine.findCardInZone('south', 'character', MOMOO);
  const target = engine.leader('north');

  engine.declareAttack(engine.findCardInZone('south', 'character', ZORO), target, 'south');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  const offered = pick.candidates.map((c) => c.ref.id);
  assert.ok(offered.includes(cobra));
  assert.ok(!offered.includes(momoo), 'Momoo is not Alabasta');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [cobra] }, 'south');

  const lifeBefore = engine.getView('south').players.north.lifeCount;
  engine.declareAttack(cobra, target, 'south');
  assert.equal(engine.getView('south').players.north.lifeCount, lifeBefore - 1, 'Cobra attacks the turn it was played');
  const refused = engine.expectFailure({ type: 'declareAttack', seat: 'south', attackerId: momoo, targetId: target });
  assert.equal(refused.accepted, false);
});

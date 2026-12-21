// ST37-002 Usopp, Character. What its printed text promises:
// - Blocker;
// - when it is K.O.d, its player may K.O. one opposing Character of 2000 power or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const USOPP = 'ST37-002';
const NAMI = 'OP01-016'; // 2000 power; its only effect is On Play
const BEPO = 'ST02-012'; // 3000 power, no effect

test('ST37-002 blocks, and when K.O.d in that battle K.O.s an opposing Character of 2000 power or less', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: USOPP, playedOnTurn: 0 }] },
    { character: [NAMI, BEPO], activeDon: 2 },
  );
  const usopp = engine.findCardInZone('south', 'character', USOPP);
  const nami = engine.findCardInZone('north', 'character', NAMI);
  const bepo = engine.findCardInZone('north', 'character', BEPO);
  const lifeBefore = engine.getView('south').players.south.lifeCount;

  engine.endTurn('south');
  engine.asNorth().attack(engine.leader('north'), engine.leader('south'));
  engine.asSouth().chooseBlocker(USOPP);

  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore, 'the Leader took no damage');
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.instanceId === usopp), 'Usopp was K.O.d');

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  const offered = pick.candidates.map((c) => c.ref.id);
  assert.deepEqual(offered, [nami], 'only the 2000-power Character is offered, not the 3000-power one');
  engine.asSouth().chooseTargets(nami);

  const north = engine.getView('south').players.north;
  assert.ok(north.trash.some((c) => c.instanceId === nami), 'the 2000-power Character is K.O.d');
  assert.ok(north.characters.some((c) => c?.instanceId === bepo), 'the 3000-power Character stays');
});

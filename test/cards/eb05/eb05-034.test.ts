// EB05-034 Sugar, Character. What its printed text promises: when played, its
// player may return 2 DON!! from their field to the DON!! deck; if they then
// still have 7 or more DON!! on their field, up to 1 opposing Character gets
// -4000 power for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const SUGAR = 'EB05-034';
const HIGUMA = 'OP13-013'; // 3000 power

function playSugarAndReturnTwo(fieldDon: number) {
  const engine = OnePieceTestEngine.create({ hand: [SUGAR], activeDon: fieldDon }, { character: [HIGUMA] });
  engine.asSouth().play(SUGAR);
  engine.asSouth().acceptOptional();
  engine.resolveDecision('effectCostReturnDon', { selectedIds: ['rested-don:0', 'rested-don:1'] }, 'south');
  return engine;
}

test('EB05-034 gives an opposing Character -4000 when 7 DON!! remain after returning 2', () => {
  const engine = playSugarAndReturnTwo(9);
  const south = engine.getView('south').players.south;
  assert.equal(south.activeDon + south.restedDon, 7, 'two DON!! returned');
  assert.equal(south.donDeckCount, 12);

  const higuma = engine.findCardInZone('north', 'character', HIGUMA);
  engine.asSouth().chooseTargets(higuma);
  const target = engine.getView('north').players.north.characters.find((c) => c?.instanceId === higuma);
  assert.equal(target?.power, -1000, '3000 power less 4000');
});

test('EB05-034 does nothing more when only 6 DON!! remain after returning 2', () => {
  const engine = playSugarAndReturnTwo(8);
  const south = engine.getView('south').players.south;
  assert.equal(south.activeDon + south.restedDon, 6);
  assert.equal(engine.hasPendingChoice('south'), false, 'no target is asked for');
  const higuma = engine.getView('north').players.north.characters.find((c) => c?.cardId === HIGUMA);
  assert.equal(higuma?.power, 3000);
});

// EB05-043 Perona, Character. What its printed text promises: when it is K.O.'d,
// its player chooses to K.O. or to rest up to 1 opposing Character of cost 6 or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const PERONA = 'EB05-043';
const CROCUS = 'EB01-041'; // 8000 power, cost 6
const JONATHAN = 'EB02-043'; // 9000 power, cost 7
const HIGUMA = 'OP13-013'; // cost 1

function koPerona() {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: PERONA, rested: true }] },
    { character: [{ cardId: CROCUS, playedOnTurn: 0 }, JONATHAN, HIGUMA] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(CROCUS, PERONA);
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === PERONA), 'Perona was K.O.d');
  return engine;
}

function offered(engine: OnePieceTestEngine) {
  const step = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a target choice, got ${step?.kind}`);
  return step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId);
}

const northCharacter = (engine: OnePieceTestEngine, cardId: string) =>
  engine.getView('north').players.north.characters.find((c) => c?.cardId === cardId);

test('EB05-043 on K.O. may K.O. an opposing Character of cost 6 or less', () => {
  const engine = koPerona();
  engine.asSouth().chooseOption('effectActionChoice', '0');
  assert.deepEqual(offered(engine).sort(), [CROCUS, HIGUMA].sort(), 'the cost 7 Jonathan is not offered');
  engine.asSouth().chooseTargets(CROCUS);
  assert.ok(engine.getView('north').players.north.trash.some((c) => c.cardId === CROCUS), 'Crocus was K.O.d');
  assert.ok(northCharacter(engine, JONATHAN));
});

test('EB05-043 on K.O. may instead rest an opposing Character of cost 6 or less', () => {
  const engine = koPerona();
  assert.equal(northCharacter(engine, HIGUMA)?.rested, false);
  engine.asSouth().chooseOption('effectActionChoice', '1');
  assert.deepEqual(offered(engine).sort(), [CROCUS, HIGUMA].sort(), 'the cost 7 Jonathan is not offered');
  engine.asSouth().chooseTargets(HIGUMA);
  assert.equal(northCharacter(engine, HIGUMA)?.rested, true, 'Higuma was rested, not K.O.d');
  assert.equal(engine.getView('north').players.north.trash.length, 0);
});

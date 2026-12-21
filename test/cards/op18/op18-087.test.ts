// OP18-087 Stansen, Character. What its printed text promises:
// - its cost counts 12 higher;
// - while every Character its player has costs 12 or more, it has 2000 more power.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const STANSEN = 'OP18-087';
const GOLDBERG = 'OP18-086'; // cost 3 that counts as 15
const KAROO = 'ST01-003'; // cost 1, no effect

function stansenOn(engine: OnePieceTestEngine) {
  return engine.getView('south').players.south.characters.find((c) => c?.cardId === STANSEN);
}

test('OP18-087 counts as cost 15 and gains 2000 power while all its side has cost 12 or more', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: STANSEN, playedOnTurn: 0 }, { cardId: GOLDBERG, playedOnTurn: 0 }] },
    { character: [{ cardId: KAROO, playedOnTurn: 0 }] },
  );
  assert.equal(stansenOn(engine)?.cost, 15);
  assert.equal(stansenOn(engine)?.power, 6000, 'printed 4000 plus 2000; the opponent\'s cheap Character does not count');
});

test('OP18-087 has its printed power while its side has a Character under cost 12', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: STANSEN, playedOnTurn: 0 }, { cardId: KAROO, playedOnTurn: 0 }] },
    {},
  );
  assert.equal(stansenOn(engine)?.cost, 15);
  assert.equal(stansenOn(engine)?.power, 4000);
});

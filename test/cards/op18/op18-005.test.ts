// OP18-005 Kung Fu Jugon, 0 power. What its printed text promises: during its
// player's turn it gains +1000 power for each Kung Fu Jugon its player has.
// Sandpiece counts its player's Characters of that name, itself included.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const JUGON = 'OP18-005';
const MOMOO = 'OP03-035'; // another Character, no effect

function jugonPowers(engine: OnePieceTestEngine) {
  return engine
    .getView('south')
    .players.south.characters.filter((c) => c?.cardId === JUGON)
    .map((c) => c!.power);
}

test('OP18-005 gains +1000 power for each Kung Fu Jugon on its turn', () => {
  const one = OnePieceTestEngine.create({ character: [JUGON, MOMOO] }, {});
  assert.deepEqual(jugonPowers(one), [1000], 'one Jugon counts itself');

  const three = OnePieceTestEngine.create({ character: [JUGON, JUGON, JUGON, MOMOO] }, {});
  assert.deepEqual(jugonPowers(three), [3000, 3000, 3000], 'three Jugons: +3000 each; Momoo does not count');
});

test('OP18-005 gains nothing on the opponent turn', () => {
  const engine = OnePieceTestEngine.create({ character: [JUGON, JUGON] }, {}, { activeSeat: 'north' });
  assert.deepEqual(jugonPowers(engine), [0, 0]);
});

// ST37-008 Roronoa Zoro, Character. What its printed text promises:
// - with at least 1 DON!! given to it, it has +1000 power.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const ZORO = 'ST37-008';

test('ST37-008 has 4000 power alone and 1000 more on its turn with a DON!! given to it', () => {
  const engine = OnePieceTestEngine.create({ character: [{ cardId: ZORO, playedOnTurn: 0 }], activeDon: 1 }, {});
  const zoro = engine.findCardInZone('south', 'character', ZORO);
  const power = () => engine.getView('south').players.south.characters.find((c) => c?.instanceId === zoro)?.power;

  assert.equal(power(), 4000, 'no DON!! given, no bonus');
  engine.attachDon(zoro, 1, 'south');
  // The given DON!! adds 1000 by the rules; the card's own effect adds 1000 more.
  assert.equal(power(), 6000);
});

// EB05-038 Russian, Character. What its printed text promises: when played, up
// to 1 of its player's cards named Senor Pink gets +3000 power for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const RUSSIAN = 'EB05-038';
const SENOR_PINK = 'OP14-065'; // 5000 power
const HIGUMA = 'OP13-013'; // 3000 power, another name

test('EB05-038 gives only a Senor Pink +3000 power for the turn', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [RUSSIAN], character: [SENOR_PINK, HIGUMA], activeDon: 1 },
    {},
  );
  engine.asSouth().play(RUSSIAN);

  const step = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a target choice, got ${step?.kind}`);
  const state = engine.getState();
  assert.deepEqual(
    step.candidates.filter((c) => c.legal).map((c) => state.cards[c.ref.id]!.cardId),
    [SENOR_PINK],
    'Higuma and the Leader are not offered',
  );
  engine.asSouth().chooseTargets(SENOR_PINK);

  const power = (cardId: string) =>
    engine.getView('south').players.south.characters.find((c) => c?.cardId === cardId)?.power;
  assert.equal(power(SENOR_PINK), 8000);
  assert.equal(power(HIGUMA), 3000);

  engine.asSouth().endTurn();
  assert.equal(power(SENOR_PINK), 5000, 'the boost ends with the turn');
});

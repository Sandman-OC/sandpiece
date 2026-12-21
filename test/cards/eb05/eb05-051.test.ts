// EB05-051 Ahiru, Character. What its printed text promises: when played, its
// player rests up to 1 opposing Character whose cost is at most both players'
// Life cards added together. Its [Trigger] plays Ahiru from Life.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const AHIRU = 'EB05-051';
const ULTI = 'EB05-032'; // cost 4
const MOUNTAIN_GOD = 'EB01-018'; // cost 5
const CROCUS = 'EB01-041'; // cost 6
const HIGUMA = 'OP13-013';

function offered(engine: OnePieceTestEngine) {
  const step = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a target choice, got ${step?.kind}`);
  return step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId);
}

const northCharacter = (engine: OnePieceTestEngine, cardId: string) =>
  engine.getView('north').players.north.characters.find((c) => c?.cardId === cardId);

test('EB05-051 rests an opposing Character of cost up to 4 when the players hold 2 Life each', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [AHIRU], life: 2, activeDon: 3 },
    { life: 2, character: [ULTI, MOUNTAIN_GOD, CROCUS] },
  );
  engine.asSouth().play(AHIRU);
  assert.deepEqual(offered(engine), [ULTI], 'the cost 5 and 6 Characters are out of reach');
  engine.asSouth().chooseTargets(ULTI);
  assert.equal(northCharacter(engine, ULTI)?.rested, true);
  assert.equal(northCharacter(engine, MOUNTAIN_GOD)?.rested, false);
});

test('EB05-051 [Trigger] plays Ahiru, which then reaches cost 5 with 1 and 4 Life', () => {
  const engine = OnePieceTestEngine.create(
    { life: [AHIRU, HIGUMA] },
    { character: [{ cardId: ULTI, playedOnTurn: 0 }, CROCUS, MOUNTAIN_GOD] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(ULTI, engine.leader('south'));
  engine.asSouth().activateLifeTrigger();
  assert.ok(engine.getView('south').players.south.characters.some((c) => c?.cardId === AHIRU), 'Ahiru is on the field');

  assert.deepEqual(offered(engine).sort(), [MOUNTAIN_GOD, ULTI].sort(), 'the cost 6 Crocus is out of reach');
  engine.asSouth().chooseTargets(MOUNTAIN_GOD);
  assert.equal(northCharacter(engine, MOUNTAIN_GOD)?.rested, true);
});

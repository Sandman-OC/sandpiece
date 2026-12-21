// EB05-057 Nojiko, Character. What its printed text promises:
// - once per turn in her player's Main phase, she gives up to 1 rested DON!! to
//   1 of their Leader or Characters with the Special or Wisdom attribute;
// - [Trigger]: if her player has 2 or fewer Life cards, they may play up to 1
//   Character with a [Trigger] and 6000 power or less from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const NOJIKO = 'EB05-057'; // Wisdom
const CROCUS = 'EB01-041'; // Wisdom, 8000 power
const ULTI = 'EB05-032'; // Strike
const HIGUMA = 'OP13-013'; // Slash
const KAMAKIRI = 'OP06-102'; // [Trigger], 4000 power
const S_SNAKE = 'EB03-059'; // [Trigger], 7000 power
const BOBBIN = 'OP03-103'; // no [Trigger], 4000 power

test('EB05-057 gives a rested DON!! to a Wisdom Character, once per turn', () => {
  const engine = OnePieceTestEngine.create({ character: [NOJIKO, CROCUS, ULTI, HIGUMA], restedDon: 2 }, {});
  engine.activateMain(NOJIKO);
  engine.resolveDecision('effectGiveDonCount', { optionId: '1' }, 'south');

  const step = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a target choice, got ${step?.kind}`);
  const offered = step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId);
  assert.deepEqual(offered.sort(), [NOJIKO, CROCUS].sort(), 'the Strike Leader and Ulti and the Slash Higuma are left out');
  engine.asSouth().chooseTargets(CROCUS);

  const south = engine.getView('south').players.south;
  const crocus = south.characters.find((c) => c?.cardId === CROCUS);
  assert.equal(crocus?.attachedDon, 1);
  assert.equal(crocus?.power, 9000);
  assert.equal(south.restedDon, 1);

  const again = engine.expectFailure({
    type: 'activateEffect',
    seat: 'south',
    sourceInstanceId: engine.findCardInZone('south', 'character', NOJIKO),
    trigger: 'activateMain',
  });
  assert.equal(again.accepted, false, 'a second activation in the same turn is refused');
});

function takeTriggerWithLife(lifeBefore: number) {
  const engine = OnePieceTestEngine.create(
    { life: [NOJIKO, ...Array(lifeBefore - 1).fill(HIGUMA)], hand: [KAMAKIRI, S_SNAKE, BOBBIN] },
    { character: [{ cardId: ULTI, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(ULTI, engine.leader('south'));
  engine.asSouth().chooseCounter();
  engine.asSouth().activateLifeTrigger();
  return engine;
}

test('EB05-057 [Trigger] with 2 Life left plays a [Trigger] Character of 6000 power or less', () => {
  const engine = takeTriggerWithLife(3);
  const step = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a play choice, got ${step?.kind}`);
  const offered = step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId);
  assert.deepEqual(offered, [KAMAKIRI], 'the 7000 power S-Snake and the Trigger-less Bobbin are left out');

  engine.asSouth().choosePlay(KAMAKIRI);
  assert.ok(engine.getView('south').players.south.characters.some((c) => c?.cardId === KAMAKIRI));
});

test('EB05-057 [Trigger] plays nothing with 3 Life left', () => {
  const engine = takeTriggerWithLife(4);
  assert.equal(engine.hasPendingChoice('south'), false);
  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, 3);
  assert.equal(south.hand.length, 3);
  assert.equal(south.characters.filter(Boolean).length, 0);
});

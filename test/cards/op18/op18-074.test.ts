// OP18-074, Event. What its printed text promises:
// - as a Counter, if its player has a Stage of cost 5 or more, up to one of their
//   Leader or Characters gains 4000 power for the battle;
// - as a Trigger, its player may return 1 DON!! to the DON!! deck to add up to two
//   Stage cards from their trash to hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-074'; // cost 1
const BIRDCAGE = 'OP05-040'; // Stage, cost 5, inactive without a Doflamingo Leader
const DRUM_KINGDOM = 'OP08-020'; // Stage, cost 1
const ARK_NOAH = 'OP06-041'; // Stage, cost 6
const KRIEG = 'OP01-066'; // Character
const URASHIMA = 'OP01-092'; // 9000 power, no effect
const SAN_GOROU = 'OP05-065'; // 8000 power, no effect

function counterAgainstSanGorou(stage: string) {
  const engine = OnePieceTestEngine.create(
    { hand: [CARD], activeDon: 1, stage },
    { character: [{ cardId: SAN_GOROU, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  const south = engine.asSouth();
  engine.asNorth().attack(SAN_GOROU, engine.leader('south'));
  south.chooseCounter(CARD);
  if (south.hasPendingChoice()) south.chooseTargets(south.leader());
  return engine;
}

test('OP18-074 gives the Leader 4000 power as a Counter with a cost 5 Stage', () => {
  const engine = counterAgainstSanGorou(BIRDCAGE);
  assert.equal(engine.getView('south').players.south.lifeCount, 4, 'the 5000 power Leader at 9000 held off the 8000 attack');
});

test('OP18-074 gives no power as a Counter with only a cost 1 Stage', () => {
  const engine = counterAgainstSanGorou(DRUM_KINGDOM);
  assert.equal(engine.getView('south').players.south.lifeCount, 3, 'the attack hit');
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === CARD), 'the Event was still used');
});

test('OP18-074 returns 1 DON!! as a Trigger to add up to 2 Stages from the trash to hand', () => {
  const engine = OnePieceTestEngine.create(
    { life: [CARD, 'OP13-013'], activeDon: 1, donDeckCount: 0, trash: [BIRDCAGE, KRIEG, ARK_NOAH, DRUM_KINGDOM] },
    { character: [{ cardId: URASHIMA, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  const south = engine.asSouth();

  engine.asNorth().attack(URASHIMA, engine.leader('south'));
  south.activateLifeTrigger();
  if (engine.getView('south').decisions[0]?.extensions?.resolutionIntent === 'effectOptional') south.acceptOptional();
  assert.equal(engine.getState().players.south.donDeckCount, 1, '1 DON!! went back to the DON!! deck');
  const step = south.pendingDecision('effectTargetSelection').steps[0];
  const offered = step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
  assert.deepEqual(new Set(offered), new Set([BIRDCAGE, ARK_NOAH, DRUM_KINGDOM]), 'Krieg is not a Stage');
  south.chooseTargets(BIRDCAGE, ARK_NOAH);

  assert.deepEqual(south.view().players.south.hand.map((c) => c.cardId).sort(), [ARK_NOAH, BIRDCAGE].sort());
});

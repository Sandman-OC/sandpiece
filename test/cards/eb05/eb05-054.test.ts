// EB05-054 Charlotte Brulee, Character with no printed effect but a [Trigger]:
// her player may play up to 2 Big Mom Pirates Characters with 4000 power from
// their hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const BRULEE = 'EB05-054';
const ULTI = 'EB05-032';
const HIGUMA = 'OP13-013';
const BOBBIN = 'OP03-103'; // Big Mom Pirates, 4000 power
const PUDDING = 'OP17-109'; // Big Mom Pirates, 4000 power
const KINGBAUM = 'OP03-100'; // Big Mom Pirates, 5000 power
const PEKOMS = 'ST07-014'; // Big Mom Pirates, 5000 power
const SAI = 'OP01-012'; // 4000 power, another type

test('EB05-054 [Trigger] plays 2 Big Mom Pirates Characters of 4000 power from hand', () => {
  const engine = OnePieceTestEngine.create(
    { life: [BRULEE, HIGUMA], hand: [BOBBIN, PUDDING, KINGBAUM, SAI, PEKOMS] },
    { character: [{ cardId: ULTI, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(ULTI, engine.leader('south'));
  engine.asSouth().chooseCounter();
  engine.asSouth().activateLifeTrigger();

  const step = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a play choice, got ${step?.kind}`);
  const offered = step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId);
  assert.deepEqual(offered.sort(), [BOBBIN, PUDDING].sort(), 'the 5000 power and non-Big Mom cards are left out');

  engine.asSouth().choosePlay(BOBBIN, PUDDING);
  const south = engine.getView('south').players.south;
  assert.deepEqual(south.characters.filter(Boolean).map((c) => c!.cardId).sort(), [BOBBIN, PUDDING].sort());
  assert.deepEqual(south.hand.map((c) => c.cardId).sort(), [KINGBAUM, SAI, PEKOMS].sort());
});

// EB05-059 Charlotte Pudding!!, Event. What its printed text promises:
// - Main: its player draws 1 card, and their Big Mom Pirates Characters with
//   4000 base power cannot be K.O.'d in battle until the end of the opponent's
//   next End Phase;
// - [Trigger]: they draw 1 card and may play up to 1 Character with a
//   [Trigger] and 4000 power from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const PUDDING_EVENT = 'EB05-059';
const BOBBIN = 'OP03-103'; // Big Mom Pirates, 4000 power, no [Trigger]
const PEKOMS = 'ST07-014'; // Big Mom Pirates, 5000 power
const SAI = 'OP01-012'; // another type, 4000 power
const KAMAKIRI = 'OP06-102'; // another type, 4000 power, [Trigger]
const KINGBAUM = 'OP03-100'; // Big Mom Pirates, 5000 power, [Trigger]
const CROCUS = 'EB01-041'; // 8000 power
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power
const ULTI = 'EB05-032'; // 6000 power
const HIGUMA = 'OP13-013';

test('EB05-059 Main draws 1 and keeps 4000 power Big Mom Pirates Characters from battle K.O.s on the next turn', () => {
  const engine = OnePieceTestEngine.create(
    {
      hand: [PUDDING_EVENT],
      character: [
        { cardId: BOBBIN, rested: true },
        { cardId: PEKOMS, rested: true },
        { cardId: SAI, rested: true },
      ],
      activeDon: 1,
      deck: [HIGUMA, HIGUMA, HIGUMA],
    },
    {
      character: [
        { cardId: CROCUS, playedOnTurn: 0 },
        { cardId: MOUNTAIN_GOD, playedOnTurn: 0 },
        { cardId: ULTI, playedOnTurn: 0 },
      ],
    },
  );
  engine.asSouth().play(PUDDING_EVENT);
  assert.deepEqual(engine.getView('south').players.south.hand.map((c) => c.cardId), [HIGUMA], 'draws 1');
  engine.asSouth().endTurn();

  const target = (cardId: string) => engine.findCardInZone('south', 'character', cardId);
  engine.asNorth().attack(CROCUS, target(BOBBIN));
  engine.asNorth().attack(MOUNTAIN_GOD, target(SAI));
  engine.asNorth().attack(ULTI, target(PEKOMS));

  const south = engine.getView('south').players.south;
  assert.deepEqual(south.characters.filter(Boolean).map((c) => c!.cardId), [BOBBIN], 'Bobbin survives the 8000 attack');
  assert.ok(south.trash.some((c) => c.cardId === SAI), 'Sai is not Big Mom Pirates');
  assert.ok(south.trash.some((c) => c.cardId === PEKOMS), 'Pekoms has 5000 base power');
});

test('EB05-059 [Trigger] draws 1 and plays a [Trigger] Character with 4000 power', () => {
  const engine = OnePieceTestEngine.create(
    { life: [PUDDING_EVENT, HIGUMA], hand: [KAMAKIRI, BOBBIN, KINGBAUM], deck: [HIGUMA, HIGUMA] },
    { character: [{ cardId: ULTI, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(ULTI, engine.leader('south'));
  engine.asSouth().chooseCounter();
  engine.asSouth().activateLifeTrigger();

  assert.equal(engine.getView('south').players.south.deckCount, 1, 'draws 1');
  const step = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a play choice, got ${step?.kind}`);
  const offered = step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId);
  assert.deepEqual(offered, [KAMAKIRI], 'Bobbin has no [Trigger] and Kingbaum has 5000 power');

  engine.asSouth().choosePlay(KAMAKIRI);
  assert.ok(engine.getView('south').players.south.characters.some((c) => c?.cardId === KAMAKIRI));
});

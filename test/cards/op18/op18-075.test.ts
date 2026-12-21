// OP18-075 Thousand Sunny, Stage. What its printed text promises:
// - when played, its player draws one card and then adds up to one rested DON!!
//   from their DON!! deck;
// - as an Activate: Main, its player may return 2 DON!! to the DON!! deck and rest
//   it to set up to one of their Straw Hat Crew Characters with 7000 power or less
//   as active.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-075'; // cost 5
const USOPP = 'OP09-063'; // Straw Hat Crew, 6000 power, no effect
const SAN_GOROU = 'OP05-065'; // Straw Hat Crew, 8000 power, no effect
const KRIEG = 'OP01-066'; // Krieg Pirates, 6000 power, no effect

test('OP18-075 draws 1 and adds 1 rested DON!! when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD], activeDon: 5, deck: 3, donDeckCount: 5 }, {});
  const south = engine.asSouth();

  south.play(CARD);
  south.chooseAddDon(1);

  const view = south.view().players.south;
  assert.equal(view.hand.length, 1, 'drew 1');
  assert.equal(view.restedDon, 6, '5 rested to play it and 1 added rested');
  assert.equal(engine.getState().players.south.donDeckCount, 4);
});

test('OP18-075 returns 2 DON!! and rests itself to set a Straw Hat Crew Character of 7000 power or less active', () => {
  const engine = OnePieceTestEngine.create(
    {
      stage: CARD,
      activeDon: 3,
      donDeckCount: 0,
      character: [
        { cardId: USOPP, playedOnTurn: 0, rested: true },
        { cardId: SAN_GOROU, playedOnTurn: 0, rested: true },
        { cardId: KRIEG, playedOnTurn: 0, rested: true },
      ],
    },
    {},
  );
  const south = engine.asSouth();

  south.activateMain(CARD);
  south.acceptOptional();
  assert.equal(engine.getState().players.south.donDeckCount, 2, '2 DON!! went back to the DON!! deck');
  const step = south.pendingDecision('effectTargetSelection').steps[0];
  const offered = step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
  assert.deepEqual(offered, [USOPP], 'neither the 8000 power one nor the Krieg Pirates one');
  south.chooseTargets(USOPP);

  const view = south.view().players.south;
  assert.equal(view.characters.find((c) => c?.cardId === USOPP)?.rested, false, 'Usopp is active');
  assert.equal(view.stage?.rested, true, 'the Stage was rested');
});

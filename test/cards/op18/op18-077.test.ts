// OP18-077 White Hobby Horse 1, Stage. What its printed text promises:
// - when played, its player draws one card and then adds up to one rested DON!!
//   from their DON!! deck;
// - as an Activate: Main, its player may rest it to give up to one of their Straw
//   Hat Crew Characters Rush: Character (it may attack Characters on the turn it is
//   played) for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-077'; // cost 5
const USOPP = 'OP09-063'; // Straw Hat Crew, cost 4, no effect
const KRIEG = 'OP01-066'; // Krieg Pirates, cost 4, no effect
const BELLAMY = 'OP01-076'; // 4000 power, no effect

test('OP18-077 draws 1 and adds 1 rested DON!! when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD], activeDon: 5, deck: 3, donDeckCount: 5 }, {});
  const south = engine.asSouth();

  south.play(CARD);
  south.chooseAddDon(1);

  const view = south.view().players.south;
  assert.equal(view.hand.length, 1, 'drew 1');
  assert.equal(view.restedDon, 6, '5 rested to play it and 1 added rested');
});

test('OP18-077 rests itself so a Straw Hat Crew Character played this turn can attack a Character', () => {
  const engine = OnePieceTestEngine.create(
    { stage: CARD, hand: [USOPP, KRIEG], activeDon: 8 },
    { character: [{ cardId: BELLAMY, playedOnTurn: 0, rested: true }] },
  );
  const south = engine.asSouth();

  south.play(USOPP);
  south.play(KRIEG);
  south.activateMain(CARD);
  south.acceptOptional();
  const step = south.pendingDecision('effectTargetSelection').steps[0];
  const offered = step?.kind === 'selectEntity' ? step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId) : [];
  assert.deepEqual(offered, [USOPP], 'the Krieg Pirates Character is not offered');
  south.chooseTargets(USOPP);
  assert.equal(south.view().players.south.stage?.rested, true, 'the Stage was rested');

  const usopp = south.findOnField(USOPP);
  const atLeader = south.expectFailure({ type: 'declareAttack', attackerId: usopp, targetId: engine.leader('north') });
  assert.equal(atLeader.accepted, false, 'it still cannot attack the Leader');
  south.attack(USOPP, BELLAMY);
  assert.ok(engine.getView('north').players.north.trash.some((c) => c.cardId === BELLAMY), 'it attacked and K.O.d Bellamy');
});

// OP18-078 Mini-Merry, Stage. What its printed text promises:
// - when played, its player draws one card and then adds up to one rested DON!!
//   from their DON!! deck;
// - as an Activate: Main, its player may rest it to give up to four of their Leader
//   or Characters one rested DON!! each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-078'; // cost 5
const KRIEG = 'OP01-066';
const BELLAMY = 'OP01-076';
const MARCO = 'OP01-023';
const KINGDEW = 'OP02-006';

test('OP18-078 draws 1 and adds 1 rested DON!! when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [CARD], activeDon: 5, deck: 3, donDeckCount: 5 }, {});
  const south = engine.asSouth();

  south.play(CARD);
  south.chooseAddDon(1);

  const view = south.view().players.south;
  assert.equal(view.hand.length, 1, 'drew 1');
  assert.equal(view.restedDon, 6, '5 rested to play it and 1 added rested');
});

test('OP18-078 rests itself to give up to 4 of its player\'s cards 1 rested DON!! each', () => {
  const engine = OnePieceTestEngine.create(
    { stage: CARD, restedDon: 6, character: [KRIEG, BELLAMY, MARCO, KINGDEW].map((cardId) => ({ cardId, playedOnTurn: 0 })) },
    {},
  );
  const south = engine.asSouth();

  south.activateMain(CARD);
  south.acceptOptional();
  const step = south.pendingDecision('effectTargetSelection').steps[0];
  assert.equal(step?.kind === 'selectEntity' ? step.max : 0, 4, 'at most 4 of the 5 cards');
  south.chooseTargets(south.leader(), KRIEG, BELLAMY, MARCO);

  const view = south.view().players.south;
  assert.equal(view.leader.attachedDon, 1);
  assert.deepEqual(view.characters.filter((c) => c).map((c) => [c!.cardId, c!.attachedDon]), [
    [KRIEG, 1],
    [BELLAMY, 1],
    [MARCO, 1],
    [KINGDEW, 0],
  ]);
  assert.equal(view.restedDon, 2, '4 of the 6 rested DON!! were given');
  assert.equal(view.stage?.rested, true, 'the Stage was rested');
});

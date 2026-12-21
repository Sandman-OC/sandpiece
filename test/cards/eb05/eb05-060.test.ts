// EB05-060 Take Care of Lilith!!!, Event. What its printed text promises:
// - Main: its player may trash 1 of their Egghead Characters of cost 5 or more
//   to put up to 1 card from the top of their deck on top of their Life;
// - Counter: they may turn the top card of their Life face-up to give up to 1
//   of their Leader or Characters +4000 power for the battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const LILITH_EVENT = 'EB05-060';
const S_SNAKE = 'EB03-059'; // Egghead, cost 6
const LILITH = 'EB03-058'; // Egghead, cost 5
const S_BEAR = 'OP08-113'; // Egghead, cost 3
const CROCUS = 'EB01-041'; // another type, cost 6, 8000 power
const ULTI = 'EB05-032';
const HIGUMA = 'OP13-013';

test('EB05-060 Main trashes an Egghead Character of cost 5 or more to add the top deck card to Life', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [LILITH_EVENT], character: [S_SNAKE, LILITH, S_BEAR, CROCUS], activeDon: 1, deck: [ULTI, HIGUMA] },
    {},
  );
  engine.asSouth().play(LILITH_EVENT);
  engine.asSouth().acceptOptional();

  const payment = engine.pendingDecision('effectCostTrashCharacter', 'south');
  const step = payment.steps[0];
  if (step?.kind !== 'payCost') assert.fail(`expected a cost payment, got ${step?.kind}`);
  const offered = step.candidates.map((c) => engine.getState().cards[c.ref.id]!.cardId);
  assert.deepEqual(offered.sort(), [S_SNAKE, LILITH].sort(), 'the cost 3 S-Bear and the non-Egghead Crocus are left out');
  engine.exec({
    type: 'resolvePrompt',
    seat: 'south',
    promptId: payment.id,
    selectedIds: [engine.findCardInZone('south', 'character', S_SNAKE)],
  });
  engine.resolveDecision('effectAddToLifeFromDeck', { optionId: '1' }, 'south');

  const south = engine.getView('south').players.south;
  assert.ok(south.trash.some((c) => c.cardId === S_SNAKE), 'S-Snake paid the cost');
  assert.equal(south.lifeCount, 5);
  assert.equal(south.deckCount, 1);
  const topLife = engine.getState().players.south.life[0]!;
  assert.equal(engine.getState().cards[topLife]?.cardId, ULTI, 'the top deck card is now the top Life card');
});

test('EB05-060 Counter turns the top Life card face-up for +4000, enough to stop an 8000 attack', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [LILITH_EVENT], life: [ULTI, HIGUMA], activeDon: 1 },
    { character: [{ cardId: CROCUS, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  const topLife = engine.getState().players.south.life[0]!;
  assert.equal(engine.getState().cards[topLife]?.faceUp, false);

  engine.asNorth().attack(CROCUS, engine.leader('south'));
  engine.asSouth().chooseCounter(LILITH_EVENT);
  engine.asSouth().acceptOptional();
  engine.asSouth().chooseTargets(engine.leader('south'));

  assert.equal(engine.getState().cards[topLife]?.faceUp, true, 'the top Life card is face-up');
  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, 2, '9000 beats 8000, no Life lost');
  assert.equal(south.leader.power, 5000, 'the boost lasts only for the battle');
});

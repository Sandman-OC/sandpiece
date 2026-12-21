// EB05-055 Nami, Character. What its printed text promises:
// - when played on her player's own turn, if their Leader is Wisdom, up to 1
//   card from the top of their deck goes on top of their Life;
// - [Trigger]: her player may trash 1 card from hand; then, if they have 2 or
//   fewer Life cards, she is played.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const NAMI = 'EB05-055';
const NAMI_LEADER = 'OP03-040'; // Wisdom
const ULTI = 'EB05-032';
const CROCUS = 'EB01-041';
const HIGUMA = 'OP13-013';

test('EB05-055 played on her own turn under a Wisdom Leader adds the top deck card to Life', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: NAMI_LEADER, hand: [NAMI], activeDon: 5, life: 2, deck: [CROCUS, HIGUMA] },
    {},
  );
  engine.asSouth().play(NAMI);
  engine.resolveDecision('effectAddToLifeFromDeck', { optionId: '1' }, 'south');

  const south = engine.getView('south').players.south;
  assert.equal(south.lifeCount, 3);
  assert.equal(south.deckCount, 1);
  const topLife = engine.getState().players.south.life[0]!;
  assert.equal(engine.getState().cards[topLife]?.cardId, CROCUS, 'the top deck card is now the top Life card');
});

test('EB05-055 adds nothing under a Leader without the Wisdom attribute', () => {
  const engine = OnePieceTestEngine.create({ hand: [NAMI], activeDon: 5, life: 2, deck: [CROCUS, HIGUMA] }, {});
  engine.asSouth().play(NAMI);
  assert.equal(engine.hasPendingChoice('south'), false);
  assert.equal(engine.getView('south').players.south.lifeCount, 2);
});

test('EB05-055 [Trigger] plays her with 2 Life left, but on the opponent turn she adds no Life', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: NAMI_LEADER, life: [NAMI, HIGUMA, HIGUMA], hand: [ULTI], deck: [CROCUS, HIGUMA] },
    { character: [{ cardId: ULTI, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(ULTI, engine.leader('south'));
  engine.asSouth().chooseCounter();
  engine.asSouth().activateLifeTrigger();
  engine.asSouth().acceptOptional();

  assert.equal(engine.hasPendingChoice('south'), false, 'no Life is offered on the opponent turn');
  const south = engine.getView('south').players.south;
  assert.ok(south.characters.some((c) => c?.cardId === NAMI), 'Nami is played');
  assert.ok(south.trash.some((c) => c.cardId === ULTI), 'the cost is paid');
  assert.equal(south.lifeCount, 2);
  assert.equal(south.deckCount, 2);
});

// OP18-041 Ms. All Sunday, Leader. What its printed text promises:
// - when one of its player's Characters whose types include Baroque Works and
//   whose base power is 3000 or more is K.O.'d, its player draws one card and the
//   opponent trashes one card from their hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const LEADER = 'OP18-041';
const CROCODILE = 'OP02-053'; // Former Baroque Works, 7000 base power, no effect
const VALENTINE = 'OP04-066'; // Baroque Works, 2000 base power, only an On Play
const KRIEG = 'OP01-066'; // Krieg Pirates, 6000 base power, no effect
const URASHIMA = 'OP01-092'; // 9000 power, no effect

function setup() {
  const engine = OnePieceTestEngine.create(
    {
      leaderCardId: LEADER,
      character: [
        { cardId: CROCODILE, playedOnTurn: 0, rested: true },
        { cardId: VALENTINE, playedOnTurn: 0, rested: true },
        { cardId: KRIEG, playedOnTurn: 0, rested: true },
      ],
      deck: 10,
    },
    {
      character: [
        { cardId: URASHIMA, playedOnTurn: 0 },
        { cardId: URASHIMA, playedOnTurn: 0 },
      ],
      hand: 3,
    },
    { activeSeat: 'north' },
  );
  const attackers = engine.getState().players.north.characterArea.filter((id): id is string => Boolean(id));
  return { engine, attackers };
}

function counts(engine: OnePieceTestEngine) {
  return {
    southHand: engine.getView('south').players.south.hand.length,
    northHand: engine.getView('north').players.north.hand.length,
    northTrash: engine.getView('north').players.north.trash.length,
  };
}

test('OP18-041 draws 1 and makes the opponent trash 1 when a Baroque Works Character of 3000 base power or more is K.O.d', () => {
  const { engine, attackers } = setup();
  const before = counts(engine);

  engine.declareAttack(attackers[0]!, engine.findCardInZone('south', 'character', CROCODILE), 'north');
  const north = engine.asNorth();
  const choice = north.pendingDecision('effectTrashFromHandSelection');
  assert.equal(choice.actorId, 'north', 'the opponent picks the card they trash');
  north.trashFromHand(engine.getState().players.north.hand[0]!);

  const after = counts(engine);
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === CROCODILE), 'Crocodile was K.O.d');
  assert.equal(after.southHand, before.southHand + 1, 'draws 1');
  assert.equal(after.northHand, before.northHand - 1, 'the opponent loses 1 card from hand');
  assert.equal(after.northTrash, before.northTrash + 1, 'into their trash');
});

test('OP18-041 does nothing when the K.O.d Character is under 3000 base power or not Baroque Works', () => {
  const { engine, attackers } = setup();
  const before = counts(engine);

  engine.declareAttack(attackers[0]!, engine.findCardInZone('south', 'character', VALENTINE), 'north');
  engine.declareAttack(attackers[1]!, engine.findCardInZone('south', 'character', KRIEG), 'north');

  const trash = engine.getView('south').players.south.trash.map((c) => c.cardId);
  assert.ok(trash.includes(VALENTINE) && trash.includes(KRIEG), 'both were K.O.d');
  assert.equal(engine.hasPendingChoice('north'), false, 'the opponent is not asked to trash');
  assert.deepEqual(counts(engine), before, 'no draw and no trash');
});

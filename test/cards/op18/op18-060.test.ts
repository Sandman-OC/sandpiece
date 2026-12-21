// OP18-060 Saint Gunko, Leader. What its printed text promises:
// - once per turn, when its player plays a Character from their trash, they draw
//   two cards and then trash one card from hand;
// - once per turn, as an Activate: Main, its player may trash a card from hand;
//   then, only if they have a Character with 8000 base power or more, they add up
//   to one active DON!! from their DON!! deck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const LEADER = 'OP18-060';
const HAMLET = 'OP08-090'; // cost 3, plays a cost 2 or less SMILE Character from the trash when played
const SPEED = 'OP01-104'; // SMILE, cost 2, no effect when played
const URASHIMA = 'OP01-092'; // 9000 base power, no effect
const KRIEG = 'OP01-066'; // 6000 base power, no effect

test('OP18-060 draws 2 and trashes 1 when a Character is played from the trash, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: LEADER, hand: [HAMLET, HAMLET, KRIEG], trash: [SPEED, SPEED], activeDon: 6, deck: 10 },
    {},
  );
  const south = engine.asSouth();
  const inHand = (cardId: string) => engine.getState().players.south.hand.find((id) => engine.getState().cards[id]!.cardId === cardId)!;

  south.play(HAMLET);
  assert.equal(south.view().players.south.hand.length, 2, 'playing Hamlet from hand draws nothing');
  south.choosePlay(engine.getState().players.south.trash[0]!);
  south.trashFromHand(inHand(KRIEG));

  let view = south.view().players.south;
  assert.equal(view.hand.length, 3, '2 drawn and 1 trashed');
  assert.ok(view.trash.some((c) => c.cardId === KRIEG), 'the chosen card was trashed');

  south.play(HAMLET);
  south.choosePlay(engine.getState().players.south.trash.find((id) => engine.getState().cards[id]!.cardId === SPEED)!);

  view = south.view().players.south;
  assert.equal(view.characters.filter((c) => c?.cardId === SPEED).length, 2, 'both Speeds were played from the trash');
  assert.equal(view.hand.length, 2, 'the second one draws nothing');
  assert.equal(engine.hasPendingChoice('south'), false);
});

test('OP18-060 trashes a card to add 1 active DON!! with an 8000 base power Character, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: LEADER, hand: 2, character: [{ cardId: URASHIMA, playedOnTurn: 0 }], donDeckCount: 5 },
    {},
  );
  const south = engine.asSouth();

  south.activateMain(LEADER);
  south.acceptOptional();
  south.choose('effectCostTrashFromHand', [engine.getState().players.south.hand[0]!]);
  if (engine.hasPendingChoice('south')) south.chooseAddDon(1);

  const view = south.view().players.south;
  assert.equal(view.trash.length, 1, 'one card trashed');
  assert.equal(view.activeDon, 1, 'one active DON!! added');
  assert.equal(engine.getState().players.south.donDeckCount, 4);

  const again = south.expectFailure({ type: 'activateEffect', sourceInstanceId: south.leader(), trigger: 'activateMain' });
  assert.equal(again.accepted, false, 'a second activation in the same turn is refused');
});

test('OP18-060 adds no DON!! without a Character of 8000 base power or more', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: LEADER, hand: 2, character: [{ cardId: KRIEG, playedOnTurn: 0, attachedDon: 2 }], donDeckCount: 5 },
    {},
  );
  const south = engine.asSouth();

  south.activateMain(LEADER);
  south.acceptOptional();
  south.choose('effectCostTrashFromHand', [engine.getState().players.south.hand[0]!]);
  if (engine.hasPendingChoice('south')) south.chooseAddDon(1);

  assert.equal(south.view().players.south.activeDon, 0, 'Krieg at 8000 power with 2 DON!! still has 6000 base power');
  assert.equal(engine.getState().players.south.donDeckCount, 5);
});

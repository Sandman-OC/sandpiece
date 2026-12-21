// OP18-092 Roronoa Zoro, Character. What its printed text promises:
// - while any Character on the field, either side's, costs 12 or more, it has 3000
//   more power;
// - while its player has 10 or more cards in trash, it has Rush.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const ZORO = 'OP18-092';
const GOLDBERG = 'OP18-086'; // cost 3 that counts as 15
const JOHN_GIANT = 'OP05-044'; // cost 8, no effect
const KAROO = 'ST01-003';

function zoroPower(engine: OnePieceTestEngine) {
  return engine.getView('south').players.south.characters.find((c) => c?.cardId === ZORO)?.power;
}

test('OP18-092 gains 3000 power while a Character of cost 12 or more is out, even an opposing one', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: ZORO, playedOnTurn: 0 }] },
    { character: [{ cardId: GOLDBERG, playedOnTurn: 0 }] },
  );
  assert.equal(zoroPower(engine), 5000);

  const cheaper = OnePieceTestEngine.create(
    { character: [{ cardId: ZORO, playedOnTurn: 0 }] },
    { character: [{ cardId: JOHN_GIANT, playedOnTurn: 0 }] },
  );
  assert.equal(zoroPower(cheaper), 2000, 'a cost 8 Character is not enough');
});

test('OP18-092 can attack the turn it is played with 10 cards in trash, but not with 9', () => {
  const ten = OnePieceTestEngine.create({ hand: [ZORO], activeDon: 2, trash: Array(10).fill(KAROO) }, {});
  ten.play(ZORO, 'south');
  ten.attack(ZORO, ten.leader('north'), 'south');
  assert.equal(
    ten.getView('south').players.south.characters.find((c) => c?.cardId === ZORO)?.rested,
    true,
    'Zoro was allowed to attack and is rested',
  );

  const nine = OnePieceTestEngine.create({ hand: [ZORO], activeDon: 2, trash: Array(9).fill(KAROO) }, {});
  nine.play(ZORO, 'south');
  const refused = nine.expectFailure({
    type: 'declareAttack',
    seat: 'south',
    attackerId: nine.findCardInZone('south', 'character', ZORO),
    targetId: nine.leader('north'),
  });
  assert.equal(refused.accepted, false);
});

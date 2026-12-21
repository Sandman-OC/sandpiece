// OP18-001 Karoo, Leader. What its printed text promises:
// - its player's Characters that have both the Animal and the Alabasta types
//   gain Rush and +1000 power;
// - once per turn, when one of its player's Alabasta type Characters is K.O.'d,
//   its player draws 1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const LEADER = 'OP18-001';
const KAROO = 'EB02-001'; // Animal and Alabasta, 7000 power, no effect
const SANJI = 'OP04-007'; // Alabasta without Animal, 3000 power, no effect
const MOMOO = 'OP03-035'; // Animal without Alabasta, 4000 power, no effect
const COBRA = 'OP13-011'; // Alabasta, 6000 power, no effect
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power, no effect

function power(engine: OnePieceTestEngine, cardId: string): number | null | undefined {
  return engine.getView('south').players.south.characters.find((c) => c?.cardId === cardId)?.power;
}

test('OP18-001 gives Rush and +1000 power only to Characters with both the Animal and Alabasta types', () => {
  const engine = OnePieceTestEngine.create(
    {
      leaderCardId: LEADER,
      character: [
        { cardId: KAROO, playedOnTurn: 1 },
        { cardId: SANJI, playedOnTurn: 1 },
        { cardId: MOMOO, playedOnTurn: 1 },
      ],
    },
    {},
  );

  assert.equal(power(engine, KAROO), 8000, 'Animal and Alabasta: 7000 + 1000');
  assert.equal(power(engine, SANJI), 3000, 'Alabasta only: no bonus');
  assert.equal(power(engine, MOMOO), 4000, 'Animal only: no bonus');

  const target = engine.leader('north');
  for (const cardId of [SANJI, MOMOO]) {
    const refused = engine.expectFailure({
      type: 'declareAttack',
      seat: 'south',
      attackerId: engine.findCardInZone('south', 'character', cardId),
      targetId: target,
    });
    assert.equal(refused.accepted, false, `${cardId} was played this turn and has no Rush`);
  }
  const lifeBefore = engine.getView('south').players.north.lifeCount;
  engine.declareAttack(engine.findCardInZone('south', 'character', KAROO), target, 'south');
  assert.equal(engine.getView('south').players.north.lifeCount, lifeBefore - 1, 'Karoo attacks on the turn it was played');
});

test('OP18-001 draws 1 when an Alabasta Character is K.O.d, once per turn, and not for other types', () => {
  const engine = OnePieceTestEngine.create(
    {
      leaderCardId: LEADER,
      character: [
        { cardId: SANJI, rested: true },
        { cardId: COBRA, rested: true },
        { cardId: MOMOO, rested: true },
      ],
      deck: 10,
    },
    { character: [{ cardId: MOUNTAIN_GOD }, { cardId: MOUNTAIN_GOD }] },
    { activeSeat: 'north' },
  );
  const handCount = () => engine.getView('south').players.south.hand.length;
  const koInBattle = (attackerId: string, cardId: string) => {
    engine.declareAttack(attackerId, engine.findCardInZone('south', 'character', cardId), 'north');
    assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === cardId), `${cardId} was K.O.d`);
  };
  const [god1, god2] = engine.getState().players.north.characterArea.filter((id): id is string => Boolean(id));

  const start = handCount();
  koInBattle(god1!, MOMOO);
  assert.equal(handCount(), start, 'an Animal Character without the Alabasta type draws nothing');

  koInBattle(god2!, COBRA);
  assert.equal(handCount(), start + 1, 'the first Alabasta K.O. of the turn draws 1');

  koInBattle(engine.leader('north'), SANJI);
  assert.equal(handCount(), start + 1, 'a second Alabasta K.O. in the same turn draws nothing');
});

// OP18-018 Let's Go, Karoo!!, Event. What its printed text promises:
// - Main: its player's Alabasta type Characters gain +1000 power for the turn;
// - Trigger: up to 1 of its player's Leader or Characters gains +2000 power for
//   the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const EVENT = 'OP18-018';
const KAROO = 'ST01-003'; // Alabasta, 3000 power
const SANJI = 'OP04-007'; // Alabasta, 3000 power
const MOMOO = 'OP03-035'; // not Alabasta, 4000 power
const FILLER = 'OP13-013';

function powers(engine: OnePieceTestEngine) {
  return Object.fromEntries(
    engine.getView('south').players.south.characters.flatMap((c) => (c ? [[c.cardId, c.power]] : [])),
  );
}

test('OP18-018 gives all Alabasta Characters +1000 power for the turn', () => {
  const engine = OnePieceTestEngine.create({ character: [KAROO, SANJI, MOMOO], hand: [EVENT], activeDon: 1 }, {});
  engine.play(EVENT, 'south');
  assert.deepEqual(powers(engine), { [KAROO]: 4000, [SANJI]: 4000, [MOMOO]: 4000 }, 'Momoo stays at 4000');
  engine.endTurn('south');
  assert.deepEqual(powers(engine), { [KAROO]: 3000, [SANJI]: 3000, [MOMOO]: 4000 });
});

test('OP18-018 as a Trigger gives its Leader +2000 power for the turn', () => {
  const engine = OnePieceTestEngine.create(
    { life: [EVENT, FILLER, FILLER, FILLER] },
    { character: ['EB01-018'] }, // Mountain God, 7000 power
    { activeSeat: 'north' },
  );
  engine.declareAttack(engine.leader('north'), engine.leader('south'), 'north');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'south');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [engine.leader('south')] }, 'south');
  assert.equal(engine.getView('south').players.south.leader.power, 7000);

  const lifeBefore = engine.getView('south').players.south.lifeCount;
  engine.declareAttack(engine.findCardInZone('north', 'character', 'EB01-018'), engine.leader('south'), 'north');
  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore - 1, 'a 7000 attack still hits a 7000 Leader');
  engine.endTurn('north');
  assert.equal(engine.getView('south').players.south.leader.power, 5000, 'the bonus ends with the turn');
});

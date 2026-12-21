// ST38-008 Mr.0(Crocodile), Character. What its printed text promises:
// - when played and when K.O.d, its player picks one: play a Baroque Works
//   Character of cost 5 or less from their trash, or K.O. one opposing
//   Character of cost 5 or less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const MR0 = 'ST38-008';
const WEDNESDAY = 'ST38-002'; // Baroque Works, cost 5, no effect
const MR5 = 'ST38-013'; // Baroque Works, cost 6
const ROBIN = 'ST01-008'; // Straw Hat Crew, cost 3, no effect
const FRANKY = 'ST01-010'; // cost 4, no effect
const ZORO = 'ST14-013'; // cost 6, no effect

test('ST38-008 plays a Baroque Works Character of cost 5 or less from the trash when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [MR0], trash: [WEDNESDAY, MR5, ROBIN], activeDon: 7 }, {});
  const wednesday = engine.findCardInZone('south', 'trash', WEDNESDAY);

  engine.playCard(MR0, 'south');
  engine.resolveDecision('effectActionChoice', { optionId: '0' }, 'south');
  const pick = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a play pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [wednesday], 'not the cost 6 Mr.5, not the Straw Hat Crew Robin');
  engine.asSouth().choosePlay(wednesday);

  assert.ok(engine.getState().players.south.characterArea.includes(wednesday), 'Ms. Wednesday is played from the trash');
});

test('ST38-008 K.O.s an opposing Character of cost 5 or less when K.O.d', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: MR0, playedOnTurn: 0, rested: true }] },
    { character: [{ cardId: FRANKY, playedOnTurn: 0 }, ZORO], activeDon: 2 },
  );
  const mr0 = engine.findCardInZone('south', 'character', MR0);
  const franky = engine.findCardInZone('north', 'character', FRANKY);
  const zoro = engine.findCardInZone('north', 'character', ZORO);

  engine.endTurn('south');
  engine.attachDon(franky, 2, 'north');
  engine.asNorth().attack(franky, mr0);
  assert.ok(engine.getState().players.south.trash.includes(mr0), 'Mr.0 is K.O.d by the 8000-power attack');

  engine.resolveDecision('effectActionChoice', { optionId: '1' }, 'south');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.deepEqual(pick.candidates.map((c) => c.ref.id), [franky], 'the cost 6 Zoro is not offered');
  engine.asSouth().chooseTargets(franky);

  const north = engine.getState().players.north;
  assert.ok(north.trash.includes(franky), 'Franky is K.O.d');
  assert.ok(north.characterArea.includes(zoro));
});

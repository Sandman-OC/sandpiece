// ST38-003 Ms. All Sunday, Character. What its printed text promises:
// - when played, the opponent trashes a card from their hand;
// - when K.O.d, its player may play a Baroque Works Character of cost 5 or less,
//   other than another Ms. All Sunday, from hand; then one opposing Character
//   gets -2000 power for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const ALL_SUNDAY = 'ST38-003';
const WEDNESDAY = 'ST38-002'; // Baroque Works, cost 5, no effect
const MR5 = 'ST38-013'; // Baroque Works, cost 6
const ROBIN = 'ST01-008'; // Straw Hat Crew, cost 3, no effect
const FRANKY = 'ST01-010'; // 6000 power, no effect

test('ST38-003 makes the opponent trash a card from hand when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [ALL_SUNDAY], activeDon: 5 }, { hand: 2 });

  engine.playCard(ALL_SUNDAY, 'south');
  const discard = engine.pendingDecision('effectTrashFromHandSelection', 'north').steps[0];
  if (discard?.kind !== 'selectEntity') assert.fail(`expected north to pick, got ${discard?.kind}`);
  engine.resolveDecision('effectTrashFromHandSelection', { selectedIds: [discard.candidates[0]!.ref.id] }, 'north');

  assert.equal(engine.getView('north').players.north.hand.length, 1);
  assert.equal(engine.getView('north').players.north.trash.length, 1);
});

test('ST38-003 plays a Baroque Works Character of cost 5 or less when K.O.d, then lowers an opposing Character by 2000', () => {
  const engine = OnePieceTestEngine.create(
    { character: [{ cardId: ALL_SUNDAY, playedOnTurn: 0, rested: true }], hand: [ALL_SUNDAY, WEDNESDAY, MR5, ROBIN] },
    { character: [FRANKY], activeDon: 2 },
  );
  const onField = engine.findCardInZone('south', 'character', ALL_SUNDAY);
  const wednesday = engine.findCardInZone('south', 'hand', WEDNESDAY);
  const franky = engine.findCardInZone('north', 'character', FRANKY);

  engine.endTurn('south');
  engine.attachDon(engine.leader('north'), 2, 'north');
  engine.asNorth().attack(engine.leader('north'), onField);
  engine.asSouth().chooseCounter();
  assert.ok(engine.getState().players.south.trash.includes(onField), 'Ms. All Sunday is K.O.d');

  const pick = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a play pick, got ${pick?.kind}`);
  assert.deepEqual(
    pick.candidates.map((c) => c.ref.id),
    [wednesday],
    'not the other Ms. All Sunday, not the cost 6 Mr.5, not the Straw Hat Crew Robin',
  );
  engine.asSouth().choosePlay(wednesday);
  engine.asSouth().chooseTargets(franky);

  assert.ok(engine.getState().players.south.characterArea.includes(wednesday), 'Ms. Wednesday is played');
  const power = () => engine.getView('south').players.north.characters.find((c) => c?.instanceId === franky)?.power;
  assert.equal(power(), 4000);
  engine.endTurn('north');
  assert.equal(power(), 6000, 'the -2000 ends with the turn');
});

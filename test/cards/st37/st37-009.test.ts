// ST37-009 Igaram, Character. What its printed text promises:
// - when one of its player's Alabasta type Characters would leave the field
//   through an opposing effect, they may put Igaram at the bottom of the deck instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const IGARAM = 'ST37-009';
const KAROO = 'ST01-003'; // Alabasta type, 3000 power, no effect
const BEPO = 'ST02-012'; // Minks / Heart Pirates, 3000 power, no effect
const GET_OUT = 'OP09-018'; // Event: K.O. opposing Characters of 4000 total power or less

function setup() {
  const engine = OnePieceTestEngine.create(
    { character: [IGARAM, KAROO, BEPO], deck: 5 },
    { hand: [GET_OUT], activeDon: 3 },
  );
  engine.endTurn('south');
  return {
    engine,
    igaram: engine.findCardInZone('south', 'character', IGARAM),
    karoo: engine.findCardInZone('south', 'character', KAROO),
    bepo: engine.findCardInZone('south', 'character', BEPO),
  };
}

test('ST37-009 goes to the bottom of the deck in place of an Alabasta Character an opposing effect would K.O.', () => {
  const { engine, igaram, karoo } = setup();

  engine.playCard(GET_OUT, 'north');
  engine.asNorth().chooseTargets(karoo);
  engine.asSouth().acceptKoReplacement();

  const state = engine.getState().players.south;
  assert.ok(state.characterArea.includes(karoo), 'Karoo stays on the field');
  assert.equal(state.deck.at(-1), igaram, 'Igaram is at the bottom of the deck');
  assert.ok(!state.trash.includes(karoo) && !state.trash.includes(igaram));
});

test('ST37-009 does not step in for a Character without the Alabasta type', () => {
  const { engine, igaram, bepo } = setup();

  engine.playCard(GET_OUT, 'north');
  engine.asNorth().chooseTargets(bepo);

  assert.equal(engine.hasPendingChoice('south'), false, 'no replacement is offered');
  const state = engine.getState().players.south;
  assert.ok(state.trash.includes(bepo), 'Bepo is K.O.d');
  assert.ok(state.characterArea.includes(igaram), 'Igaram stays on the field');
});

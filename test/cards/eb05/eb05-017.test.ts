// EB05-017 Mermaid Cafe Dancers, Character. What its printed text promises:
// when the opponent attacks, its player may rest 1 DON!! and trash this
// Character to give their Fish-Man or Merfolk Leader +4000 power during this
// battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const DANCERS = 'EB05-017';
const SHIRAHOSHI_LEADER = 'OP11-022'; // Merfolk, 5000 power
const OTHER_LEADER = 'OP13-001'; // Supernovas, 5000 power
const CROCUS = 'EB01-041'; // 8000 power, no effect
const MOUNTAIN_GOD = 'EB01-018'; // kept in hand so the battle stops at the counter step

type Seat = 'south' | 'north';
const board = (engine: OnePieceTestEngine, seat: Seat) => engine.getView(seat).players[seat];

function prompt(engine: OnePieceTestEngine, seat: Seat) {
  const decision = engine.getView(seat).decisions.find((d) => d.kind !== 'chooseAction');
  assert.ok(decision, `${seat} is asked to choose`);
  return decision;
}

// An 8000 power attacker against a 5000 power Leader: it hits unless the
// Leader gets the +4000.
function setup(leaderCardId: string, activeDon: number) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, character: [DANCERS], hand: [MOUNTAIN_GOD], life: 4, deck: 10, activeDon, restedDon: 2 },
    { character: [{ cardId: CROCUS, playedOnTurn: 0 }], deck: 10 },
    { activeSeat: 'north' },
  );
  const dancers = engine.findCardInZone('south', 'character', DANCERS);
  const onField = () => board(engine, 'south').characters.some((c) => c?.instanceId === dancers);
  engine.asNorth().attack(CROCUS, engine.leader('south'));
  return { engine, dancers, onField };
}

test('EB05-017 rests 1 DON!! and trashes itself to give a Merfolk Leader +4000 for the battle', () => {
  const { engine, dancers, onField } = setup(SHIRAHOSHI_LEADER, 1);
  engine.acceptLeadingOptional('south');
  assert.equal(board(engine, 'south').activeDon, 0, '1 DON!! is rested');
  assert.equal(onField(), false);
  assert.ok(board(engine, 'south').trash.some((c) => c.instanceId === dancers), 'it is trashed');
  assert.equal(board(engine, 'south').leader.power, 9000);
  engine.asSouth().chooseCounter();
  assert.equal(board(engine, 'south').lifeCount, 4, 'the 9000 power Leader is not hit');
  assert.equal(board(engine, 'south').leader.power, 5000, 'the boost ends with the battle');
});

test('EB05-017 cannot be used without an active DON!!', () => {
  const { engine, onField } = setup(SHIRAHOSHI_LEADER, 0);
  assert.notEqual(prompt(engine, 'south').kind, 'confirm', 'the effect is not offered');
  engine.asSouth().chooseCounter();
  assert.equal(onField(), true, 'it stays on the field');
  assert.equal(board(engine, 'south').lifeCount, 3, 'the Leader is hit');
});

test('EB05-017 gives no power to a Leader that is neither Fish-Man nor Merfolk', () => {
  const { engine } = setup(OTHER_LEADER, 1);
  engine.acceptLeadingOptional('south');
  assert.equal(board(engine, 'south').leader.power, 5000);
  engine.asSouth().chooseCounter();
  assert.equal(board(engine, 'south').lifeCount, 3, 'the Leader is hit');
});

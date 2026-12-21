// OP18-019 Quack!!!, Event. What its printed text promises:
// - Main: if its player has no Character with 7000 base power or more, up to 1
//   opposing Character gets -3000 power for the turn;
// - Counter: its player's Leader gains +3000 power for the battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const QUACK = 'OP18-019';
const MOMOO = 'OP03-035'; // 4000 base power
const COBRA = 'OP13-011'; // 6000 base power
const BIG_KAROO = 'EB02-001'; // 7000 base power
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power

function northGodPower(engine: OnePieceTestEngine) {
  return engine.getView('south').players.north.characters.find((c) => c?.cardId === MOUNTAIN_GOD)?.power;
}

test('OP18-019 gives an opposing Character -3000 power when its player has no 7000 base power Character', () => {
  const engine = OnePieceTestEngine.create(
    { character: [MOMOO, COBRA], hand: [QUACK], activeDon: 1 },
    { character: [MOUNTAIN_GOD] },
  );
  engine.play(QUACK, 'south');
  engine.resolveDecision(
    'effectTargetSelection',
    { selectedIds: [engine.findCardInZone('north', 'character', MOUNTAIN_GOD)] },
    'south',
  );
  assert.equal(northGodPower(engine), 4000);
});

test('OP18-019 does nothing in the Main Phase while its player has a 7000 base power Character', () => {
  const engine = OnePieceTestEngine.create(
    { character: [BIG_KAROO], hand: [QUACK], activeDon: 1 },
    { character: [MOUNTAIN_GOD] },
  );
  engine.play(QUACK, 'south');
  assert.equal(engine.hasPendingChoice('south'), false);
  assert.equal(northGodPower(engine), 7000);
});

test('OP18-019 as a Counter gives its Leader +3000 power for the battle', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [QUACK], activeDon: 1 },
    { character: [MOUNTAIN_GOD] },
    { activeSeat: 'north' },
  );
  const lifeBefore = engine.getView('south').players.south.lifeCount;
  engine.declareAttack(engine.findCardInZone('north', 'character', MOUNTAIN_GOD), engine.leader('south'), 'north');
  engine.resolveDecision('battleCounter', { selectedIds: [engine.findCardInZone('south', 'hand', QUACK)] }, 'south');
  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore, 'a 7000 attack fails on an 8000 Leader');
  assert.equal(engine.getView('south').players.south.leader.power, 5000, 'the bonus lasted for that battle only');
});

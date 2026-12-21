// OP18-020 Stop Fighting!!!, Counter Event. What its printed text promises: its
// player may add all of their Life cards to hand; then, if their Leader is
// Nefeltari Vivi, the opposing Leader and all opposing Characters get -5000
// power for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const STOP = 'OP18-020';
const VIVI_LEADER = 'OP04-001'; // Nefeltari Vivi, 5 Life
const OTHER_LEADER = 'OP13-001'; // Monkey.D.Luffy
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power
const MOMOO = 'OP03-035'; // 4000 power

function counterAttack(leaderCardId: string, accept: boolean) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, hand: [STOP], activeDon: 1 },
    { character: [MOUNTAIN_GOD, MOMOO] },
    { activeSeat: 'north' },
  );
  const south = () => engine.getView('south').players.south;
  const north = () => engine.getView('south').players.north;
  const lifeBefore = south().lifeCount;
  engine.declareAttack(engine.findCardInZone('north', 'character', MOUNTAIN_GOD), engine.leader('south'), 'north');
  engine.resolveDecision('battleCounter', { selectedIds: [engine.findCardInZone('south', 'hand', STOP)] }, 'south');
  if (accept) engine.accept('south');
  else engine.decline('south');
  const powers = [north().leader.power, ...north().characters.flatMap((c) => (c ? [c.power] : []))];
  return { engine, lifeBefore, south: south(), powers };
}

test('OP18-020 adds every Life card to hand and gives the opposing Leader and Characters -5000 under Vivi', () => {
  const { lifeBefore, south, powers } = counterAttack(VIVI_LEADER, true);
  assert.equal(lifeBefore, 5);
  assert.equal(south.lifeCount, 0, 'all Life cards left');
  assert.equal(south.hand.length, 5, 'and went to hand');
  assert.deepEqual(powers, [0, 2000, -1000], 'Leader 5000, Mountain God 7000 and Momoo 4000 all lose 5000');
});

test('OP18-020 under another Leader still takes the Life cards but gives no -5000', () => {
  const { south, powers } = counterAttack(OTHER_LEADER, true);
  assert.equal(south.lifeCount, 0);
  assert.deepEqual(powers, [5000, 7000, 4000]);
});

test('OP18-020 declined keeps the Life cards and changes no power', () => {
  const { lifeBefore, south, powers } = counterAttack(VIVI_LEADER, false);
  assert.equal(south.lifeCount, lifeBefore - 1, 'only the attack took a Life card');
  assert.deepEqual(powers, [5000, 7000, 4000]);
});

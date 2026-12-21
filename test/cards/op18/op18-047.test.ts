// OP18-047 Mr.1(Daz.Bonez), Character. What its printed text promises:
// - when played, its player's Leader cannot be blocked for the rest of the turn,
//   if that Leader has the Cross Guild type or a type including Baroque Works.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CARD = 'OP18-047';
const BW_LEADER = 'OP18-041'; // Baroque Works
const CROSS_GUILD_LEADER = 'OP09-042'; // The Four Emperors / Cross Guild
const OTHER_LEADER = 'OP13-001'; // Supernovas / Straw Hat Crew
const DOMINO = 'OP02-081'; // Blocker only

function blockerAskedAfterLeaderAttack(leader: string): boolean {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: leader, hand: [CARD], activeDon: 2 },
    { character: [{ cardId: DOMINO, playedOnTurn: 0 }] },
  );
  engine.asSouth().play(CARD);
  engine.asSouth().attack(engine.leader('south'), engine.leader('north'));
  return engine.getView('north').decisions.some((d) => d.extensions?.resolutionIntent === 'battleBlocker');
}

test('OP18-047 makes a Baroque Works or Cross Guild Leader unblockable this turn', () => {
  assert.equal(blockerAskedAfterLeaderAttack(BW_LEADER), false, 'Baroque Works Leader');
  assert.equal(blockerAskedAfterLeaderAttack(CROSS_GUILD_LEADER), false, 'Cross Guild Leader');
});

test('OP18-047 leaves any other Leader blockable', () => {
  assert.equal(blockerAskedAfterLeaderAttack(OTHER_LEADER), true);
});
